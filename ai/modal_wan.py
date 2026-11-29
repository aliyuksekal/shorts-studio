"""Generate episode clips with Wan 2.2 A14B (Lightning, 4 steps) on Modal's free monthly credits (H100).

usage (GitHub Actions, MODAL_TOKEN_ID / MODAL_TOKEN_SECRET in env):
  modal run ai/modal_wan.py --ep episodes/a001-last-person [--ids "s01_1 s04_0"] [--force]
Writes <ep>/build/clips/<shot>.mp4 and merges results into <ep>/build/clips/report.json.
Model weights are cached in the Modal volume "wan-weights" (downloaded once on a cheap CPU container).
"""
import json, os, time
import modal

MODEL = "rockapaper/Wan2.2-T2V-A14B-Lightning-Diffusers-V2.0"   # Wan 2.2 A14B + lightx2v 4-step LoRA, merged
MODEL_I2V = "rockapaper/Wan2.2-I2V-A14B-Merge-Lightning-V1.0-Diffusers"  # image-to-video (owner's face keyframes)
W, H, FRAMES, FPS = 720, 1280, 81, 16
NEG = ("blurry, low quality, distorted face, deformed hands, extra fingers, extra limbs, morphing, flicker, "
       "text, subtitles, watermark, logo, static frame")

app = modal.App("scale-lab-wan")
vol = modal.Volume.from_name("wan-weights", create_if_missing=True)
image = (modal.Image.debian_slim(python_version="3.11")
         .apt_install("ffmpeg")
         .pip_install("torch", "diffusers>=0.35.1", "transformers", "accelerate", "ftfy", "sentencepiece",
                      "imageio", "imageio-ffmpeg", "huggingface_hub[hf_transfer]", "protobuf")
         .env({"HF_HOME": "/w/hf", "HF_HUB_ENABLE_HF_TRANSFER": "1"}))


@app.function(image=image, volumes={"/w": vol}, timeout=3600, cpu=4, memory=8192)
def download(model=MODEL):
    from huggingface_hub import snapshot_download
    if os.path.exists("/w/ready_" + model.replace("/", "_")):
        return "cached"
    t = time.time()
    snapshot_download(model)
    open("/w/ready_" + model.replace("/", "_"), "w").write("1")
    vol.commit()
    return "downloaded in %ds" % (time.time() - t)


@app.cls(image=image, gpu="H100", volumes={"/w": vol}, timeout=3600, scaledown_window=30, max_containers=1,
         memory=40960)
class Wan:
    @modal.enter()
    def load(self):
        import torch
        from diffusers import WanPipeline, AutoencoderKLWan
        t = time.time()
        class Pipe(WanPipeline):  # text encoder stays on CPU, everything else on the GPU (fits in 80 GB)
            @property
            def _execution_device(self):
                return torch.device("cuda")
        vae = AutoencoderKLWan.from_pretrained(MODEL, subfolder="vae", torch_dtype=torch.float32)
        self.pipe = Pipe.from_pretrained(MODEL, vae=vae, torch_dtype=torch.bfloat16)
        for name in ("transformer", "transformer_2", "vae"):
            m = getattr(self.pipe, name, None)
            if m is not None:
                m.to("cuda")
        try:
            self.pipe.vae.enable_tiling()
        except Exception:
            pass
        self.load_s = round(time.time() - t)

    @modal.method()
    def gen(self, sid, prompt, seed):
        import torch, tempfile
        from diffusers.utils import export_to_video
        t = time.time()
        try:
            with torch.no_grad():
                pe, _ = self.pipe.encode_prompt(prompt=prompt, do_classifier_free_guidance=False,
                                                device=torch.device("cpu"), dtype=torch.bfloat16,
                                                max_sequence_length=512)
            frames = self.pipe(prompt_embeds=pe.to("cuda"), height=H, width=W, num_frames=FRAMES,
                               num_inference_steps=4, guidance_scale=1.0, guidance_scale_2=1.0,
                               generator=torch.Generator("cuda").manual_seed(seed)).frames[0]
            p = tempfile.mktemp(suffix=".mp4")
            export_to_video(frames, p, fps=FPS)
            return sid, open(p, "rb").read(), "ok modal %ds (load %ss)" % (time.time() - t, self.load_s)
        except Exception as ex:
            return sid, b"", "HATA modal %s: %s" % (type(ex).__name__, str(ex)[:300])


@app.cls(image=image, gpu="H100", volumes={"/w": vol}, timeout=3600, scaledown_window=30, max_containers=1,
         memory=40960)
class WanI2V:
    @modal.enter()
    def load(self):
        import torch
        from diffusers import WanImageToVideoPipeline, AutoencoderKLWan
        t = time.time()

        class Pipe(WanImageToVideoPipeline):
            @property
            def _execution_device(self):
                return torch.device("cuda")
        vae = AutoencoderKLWan.from_pretrained(MODEL_I2V, subfolder="vae", torch_dtype=torch.float32)
        self.pipe = Pipe.from_pretrained(MODEL_I2V, vae=vae, torch_dtype=torch.bfloat16)
        for name in ("transformer", "transformer_2", "vae", "image_encoder"):
            m = getattr(self.pipe, name, None)
            if m is not None:
                m.to("cuda")
        try:
            self.pipe.vae.enable_tiling()
        except Exception:
            pass
        self.load_s = round(time.time() - t)

    @modal.method()
    def gen(self, sid, prompt, seed, jpg):
        import torch, tempfile, io
        from PIL import Image, ImageOps
        from diffusers.utils import export_to_video
        t = time.time()
        try:
            img = ImageOps.fit(Image.open(io.BytesIO(jpg)).convert("RGB"), (W, H), Image.LANCZOS)
            with torch.no_grad():
                pe, _ = self.pipe.encode_prompt(prompt=prompt, do_classifier_free_guidance=False,
                                                device=torch.device("cpu"), dtype=torch.bfloat16,
                                                max_sequence_length=512)
            frames = self.pipe(image=img, prompt_embeds=pe.to("cuda"), height=H, width=W, num_frames=FRAMES,
                               num_inference_steps=4, guidance_scale=1.0, guidance_scale_2=1.0,
                               generator=torch.Generator("cuda").manual_seed(seed)).frames[0]
            p = tempfile.mktemp(suffix=".mp4")
            export_to_video(frames, p, fps=FPS)
            return sid, open(p, "rb").read(), "ok modal-i2v %ds (load %ss)" % (time.time() - t, self.load_s)
        except Exception as ex:
            return sid, b"", "HATA modal-i2v %s: %s" % (type(ex).__name__, str(ex)[:300])


def shots(ep):
    spec = json.load(open(ep + "/spec.json"))
    out = []
    for si, s in enumerate(spec["segments"]):
        for k, p in enumerate(s["shots"]):
            out.append(("s%02d_%d" % (si, k), p.replace("{hero}", spec["hero"]) + ". " + spec["style"]))
    return out


@app.local_entrypoint()
def main(ep: str, ids: str = "", force: bool = False):
    ep = ep.rstrip("/")
    d = ep + "/build/clips"; os.makedirs(d, exist_ok=True)
    spec = json.load(open(ep + "/spec.json"))
    if spec.get("ref"):
        return main_i2v(ep, spec, d, set(ids.split()), force)
    want = set(ids.split())
    todo = [(sid, pr) for sid, pr in shots(ep)
            if (sid in want) or (not want and (force or not os.path.exists(d + "/%s.mp4" % sid)))]
    print("weights:", download.remote())
    print("clips to generate on Modal:", len(todo))
    rp = d + "/report.json"
    rep = json.load(open(rp)) if os.path.exists(rp) else {}
    if todo:
        wan = Wan()
        for sid, data, msg in wan.gen.starmap([(sid, pr, 4242 + sum(map(ord, sid))) for sid, pr in todo]):
            if data:
                open(d + "/%s.mp4" % sid, "wb").write(data)
            rep[sid] = msg; print(sid, msg, flush=True)
    json.dump(rep, open(rp, "w"), indent=1)


def main_i2v(ep, spec, d, want, force):
    """Owner's-face episodes: keyframes (<shot>.jpg) come from the fal.ai step; Modal animates them for free."""
    todo = []
    for si, s in enumerate(spec["segments"]):
        for k, p in enumerate(s["shots"]):
            sid = "s%02d_%d" % (si, k)
            if not os.path.exists(d + "/%s.jpg" % sid):
                continue
            if (sid in want) or (not want and (force or not os.path.exists(d + "/%s.mp4" % sid))):
                motion = p.replace("{hero}", "the man") + ". Cinematic, realistic motion, keep his face consistent."
                todo.append((sid, motion, 4242 + sum(map(ord, sid)), open(d + "/%s.jpg" % sid, "rb").read()))
    print("weights:", download.remote(MODEL_I2V))
    print("clips to animate on Modal:", len(todo))
    rp = d + "/report.json"
    rep = json.load(open(rp)) if os.path.exists(rp) else {}
    if todo:
        for sid, data, msg in WanI2V().gen.starmap(todo):
            if data:
                open(d + "/%s.mp4" % sid, "wb").write(data)
            rep[sid] = msg; print(sid, msg, flush=True)
    json.dump(rep, open(rp, "w"), indent=1)
