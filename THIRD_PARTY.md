# Third-party components

Original upstream copyright/license banners are retained in vendored files.

- gif.js 0.2.0, including worker: https://github.com/jnordberg/gif.js — MIT.
- JSZip 3.10.1: https://github.com/Stuk/jszip — available under MIT or GPLv3; distributed here under the MIT option.
- webm-muxer 5.0.3: https://github.com/Vanilagy/webm-muxer — MIT; loaded on demand from jsDelivr, not vendored.
- @imgly/background-removal 1.5.1: https://github.com/imgly/background-removal-js — upstream AGPL licensing and commercial licensing options apply; loaded on demand. Review its license, model licenses and redistribution/network-service obligations before deployment, especially for proprietary services. The application’s MIT license does not override these obligations.
- Pollinations image/text endpoints: https://pollinations.ai — remote service terms, quotas, model availability and licenses apply. No model weights are bundled here.
- fal.ai / Replicate: optional external paid services, subject to their terms and model-specific permissions. No endorsement or guaranteed compatibility is implied.

Bundled vendor source URLs:
- https://cdn.jsdelivr.net/npm/gif.js@0.2.0/dist/gif.js
- https://cdn.jsdelivr.net/npm/gif.js@0.2.0/dist/gif.worker.js
- https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js

The UI uses system fonts. No proprietary font assets are included.

## Image-to-image integration

- Public Gradio Space: https://huggingface.co/spaces/Manjushri/SDXL-Turbo-Img2Img-CPU (Space code metadata declares MIT).
- Underlying model: https://huggingface.co/stabilityai/sdxl-turbo — model-specific license/acceptable-use terms apply, including any commercial-use conditions. Free access to the hosted demo does not grant additional model rights.
- Uploaded resized images and prompts are sent to the Space after explicit confirmation. Its code saves an input file and Gradio caches inputs/outputs; no confidentiality, deletion policy or retention guarantee is offered by this app for third-party copies. Do not submit sensitive content.
- Non-Latin prompts are translated using the Google Translate public web endpoint (`translate.googleapis.com`). Only the prompt is sent there, not the image. This is not a contracted or guaranteed translation API; quotas, terms and availability apply. If it fails, the app asks for an English prompt instead of silently ignoring it.

Image-to-image jobs and results are kept in server memory for up to 30 minutes on read, and pruned on new submissions (at most 20 cached jobs). They are not written to the app database unless you explicitly save a result thumbnail. A server restart clears jobs. The original upload is not automatically stored by this app.
