import threading

import gigaam
import torch

from speech.audio import Samples, segments

TEXT_HEAD = "e2e"


class GigaAMRecognizer:
    def __init__(self, model_name: str, models_dir: str) -> None:
        self._model = gigaam.load_model(model_name, device="cpu", download_root=models_dir)
        embedding = getattr(self._model, "language_embedding", None)
        if embedding is None:
            raise RuntimeError(f"Model {model_name} does not take a language tag")
        self.model_name = model_name
        self.languages = frozenset(str(code) for code in embedding.languages)
        self._lock = threading.Lock()

    def transcribe(self, samples: Samples, language: str) -> str:
        with self._lock, torch.inference_mode():
            texts = [self._piece(piece, language) for piece in segments(samples)]
        return " ".join(text for text in texts if text)

    def _piece(self, samples: Samples, language: str) -> str:
        wav = torch.from_numpy(samples.copy()).unsqueeze(0)
        length = torch.full([1], wav.shape[-1])
        encoded, encoded_length = self._model(wav, length, language)
        text = self._model.decode(encoded, encoded_length)[TEXT_HEAD][0]
        return str(text).strip()
