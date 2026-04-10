import asyncio
import json
import re
import threading
from typing import Any, Dict, List, Optional, Tuple

import torch
from pypdf import PdfReader
from transformers import AutoModelForCausalLM, AutoTokenizer

from backend.config import (
    PDF_TEXT_MAX_CHARS,
    QWEN_HF_MODEL,
    QWEN_HF_MODEL_PATH,
    QWEN_MAX_NEW_TOKENS,
)

_hf_lock = threading.Lock()
_hf_bundle: Optional[Tuple[AutoTokenizer, Any]] = None

_EXTRACTION_SYSTEM = (
    "Ты помощник для извлечения библиографических данных из научной статьи. "
    "Ответь только валидным JSON-объектом без пояснений и без markdown-разметки. "
    'Ключи: "title", "authors", "year", "abstract", "tags", "journal", '
    '"volume", "pages", "doi". '
    "authors — одна строка с авторами через запятую; tags — массив из 3–7 "
    "строк с ключевыми темами; для неизвестных полей используй null."
)


def extract_pdf_text(file_path: str, max_chars: int = PDF_TEXT_MAX_CHARS) -> str:
    reader = PdfReader(file_path)
    parts: List[str] = []
    for page in reader.pages:
        text = page.extract_text()
        if text:
            parts.append(text)
        if sum(len(p) for p in parts) >= max_chars:
            break
    return "\n".join(parts).strip()[:max_chars]


def _parse_json_from_llm(content: str) -> Dict[str, Any]:
    content = content.strip()
    fence = re.search(r"```(?:json)?\s*([\s\S]*?)```", content)
    if fence:
        content = fence.group(1).strip()
    start, end = content.find("{"), content.rfind("}")
    if start == -1 or end <= start:
        raise ValueError("JSON object not found in model output")
    return json.loads(content[start:end + 1])


def _normalize_extracted(raw: Dict[str, Any]) -> Dict[str, Any]:
    tags = raw.get("tags")
    if isinstance(tags, str):
        tags = [t.strip() for t in tags.split(",") if t.strip()]
    elif not isinstance(tags, list):
        tags = []
    else:
        tags = [str(t).strip() for t in tags if str(t).strip()]

    year = raw.get("year")
    year = str(year).strip() if year not in (None, "") else None

    def opt_str(k: str) -> Optional[str]:
        v = raw.get(k)
        if v is None or v == "":
            return None
        return str(v).strip()

    return {
        "title": opt_str("title"),
        "authors": opt_str("authors"),
        "year": year,
        "abstract": opt_str("abstract"),
        "tags": tags,
        "journal": opt_str("journal"),
        "volume": opt_str("volume"),
        "pages": opt_str("pages"),
        "doi": opt_str("doi"),
    }


def _ensure_hf_qwen() -> Tuple[AutoTokenizer, Any]:
    global _hf_bundle
    with _hf_lock:
        if _hf_bundle is not None:
            return _hf_bundle
        model_id = QWEN_HF_MODEL_PATH or QWEN_HF_MODEL
        tokenizer = AutoTokenizer.from_pretrained(model_id, trust_remote_code=True)
        use_cuda = torch.cuda.is_available()
        dtype = torch.float16 if use_cuda else torch.float32
        load_kw: Dict[str, Any] = {
            "trust_remote_code": True,
            "dtype": dtype,
        }
        if use_cuda:
            load_kw["device_map"] = "auto"
        model = AutoModelForCausalLM.from_pretrained(model_id, **load_kw)
        if not use_cuda:
            model = model.to("cpu")
        model.eval()
        _hf_bundle = (tokenizer, model)
        return _hf_bundle


def _qwen_generate_sync(pdf_text: str) -> str:
    tokenizer, model = _ensure_hf_qwen()
    messages = [
        {"role": "system", "content": _EXTRACTION_SYSTEM},
        {
            "role": "user",
            "content": (
                "Ниже фрагмент текста PDF статьи. Извлеки метаданные.\n\n"
                f"{pdf_text}"
            ),
        },
    ]
    prompt = tokenizer.apply_chat_template(
        messages,
        tokenize=False,
        add_generation_prompt=True,
    )
    inputs = tokenizer(prompt, return_tensors="pt")
    device = next(model.parameters()).device
    inputs = {k: v.to(device) for k, v in inputs.items()}
    pad_id = tokenizer.pad_token_id or tokenizer.eos_token_id
    with torch.no_grad():
        out = model.generate(
            **inputs,
            max_new_tokens=QWEN_MAX_NEW_TOKENS,
            temperature=0.2,
            do_sample=True,
            pad_token_id=pad_id,
        )
    new_tokens = out[0, inputs["input_ids"].shape[-1]:]
    return tokenizer.decode(new_tokens, skip_special_tokens=True)


async def qwen_extract_metadata(pdf_text: str) -> Dict[str, Any]:
    content = await asyncio.to_thread(_qwen_generate_sync, pdf_text)
    raw = _parse_json_from_llm(content)
    return _normalize_extracted(raw)
