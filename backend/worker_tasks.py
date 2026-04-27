import asyncio
import json
import os
import time

from backend import storage
from backend.config import ML_INFERENCE_TIMEOUT_SECONDS
from backend.db import PendingUpload, SessionLocal
from backend.services.ai_extractor import (
    extract_pdf_text,
    qwen_extract_metadata,
)
from backend.services.qwen_inference_metrics import record_qwen_inference_ms
from backend.services.upload_helpers import empty_extracted_failed


async def _extract_with_timeout(pdf_text: str):
    return await asyncio.wait_for(
        qwen_extract_metadata(pdf_text),
        timeout=ML_INFERENCE_TIMEOUT_SECONDS,
    )


def process_upload(upload_id: str) -> None:
    print(f"[worker] Start job: {upload_id}", flush=True)
    db = SessionLocal()
    try:
        upload = (
            db.query(PendingUpload)
            .filter(PendingUpload.upload_id == upload_id)
            .first()
        )
        if not upload:
            print(f"[worker] Upload not found: {upload_id}", flush=True)
            return

        upload.ai_status = "processing"
        db.commit()
        print(f"[worker] Status set to processing: {upload_id}", flush=True)

        pdf_path = storage.rel_to_abs(upload.s3_key)
        if not os.path.isfile(pdf_path):
            print(f"[worker] PDF missing on disk: {pdf_path}", flush=True)
            upload.ai_status = "failed"
            upload.extracted_json = json.dumps(
                empty_extracted_failed(), ensure_ascii=False
            )
            db.commit()
            return

        try:
            pdf_text = extract_pdf_text(pdf_path)
            if not pdf_text.strip():
                raise ValueError("No text extracted from PDF")
            print(
                f"[worker] PDF text extracted ({len(pdf_text)} chars): {upload_id}",
                flush=True,
            )
            print(f"[worker] Running Qwen inference: {upload_id}", flush=True)
            t0 = time.perf_counter()
            try:
                extracted = asyncio.run(_extract_with_timeout(pdf_text))
            except Exception:
                record_qwen_inference_ms(
                    (time.perf_counter() - t0) * 1000.0,
                    False,
                )
                raise
            record_qwen_inference_ms(
                (time.perf_counter() - t0) * 1000.0,
                True,
            )
            upload.extracted_json = json.dumps(extracted, ensure_ascii=False)
            upload.ai_status = "done"
            db.commit()
            print(
                f"[worker] Inference done and saved: {upload_id}",
                flush=True,
            )
        except Exception as exc:
            print(
                f"[worker] Inference failed: {upload_id} | {exc}",
                flush=True,
            )
            upload.ai_status = "failed"
            upload.extracted_json = json.dumps(
                empty_extracted_failed(), ensure_ascii=False
            )
            db.commit()
            print(
                f"[worker] Status set to failed: {upload_id}",
                flush=True,
            )
    finally:
        db.close()
