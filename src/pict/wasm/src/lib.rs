use oxideav_pict::QuickTimeRender;
use wasm_bindgen::prelude::*;

#[wasm_bindgen]
pub fn decode(data: &[u8]) -> Result<PictImage, JsError> {
    let image = oxideav_pict::decode(data)
        .map_err(|error| JsError::new(&format!("Could not decode PICT: {error}")))?;
    // Unsupported QuickTime content does not fail the crate's decode. Do not
    // present a blank or partial canvas as a complete image.
    for payload in &image.quicktime {
        let reason = match &payload.render {
            QuickTimeRender::Rendered { matte_skipped, .. } => matte_skipped.as_deref(),
            QuickTimeRender::Unsupported { reason, .. } | QuickTimeRender::Failed(reason) => {
                Some(reason.as_str())
            }
            QuickTimeRender::NotAttempted => Some("Unrecognized QuickTime image format"),
        };
        if let Some(reason) = reason {
            return Err(JsError::new(&format!(
                "Could not render embedded QuickTime image: {reason}"
            )));
        }
    }
    Ok(PictImage {
        width: image.width,
        height: image.height,
        rgba: image.into_raw(),
    })
}

#[wasm_bindgen]
pub struct PictImage {
    width: u32,
    height: u32,
    rgba: Vec<u8>,
}

#[wasm_bindgen]
impl PictImage {
    #[wasm_bindgen(getter)]
    pub fn width(&self) -> u32 {
        self.width
    }

    #[wasm_bindgen(getter)]
    pub fn height(&self) -> u32 {
        self.height
    }

    #[wasm_bindgen(js_name = intoRgba)]
    pub fn into_rgba(self) -> Vec<u8> {
        self.rgba
    }
}
