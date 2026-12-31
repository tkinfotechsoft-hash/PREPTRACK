from django.core.exceptions import ValidationError
from PIL import Image


def validate_file_size(file_obj, max_mb=5):
    if file_obj.size > max_mb * 1024 * 1024:
        raise ValidationError(f"File size cannot exceed {max_mb} MB.")


def validate_import_extension(file_obj):
    name = file_obj.name.lower()
    if not (name.endswith(".csv") or name.endswith(".xlsx")):
        raise ValidationError("Only .csv and .xlsx files are supported.")


def validate_image_file(file_obj, max_mb=5):
    validate_file_size(file_obj, max_mb=max_mb)
    name = (file_obj.name or "").lower()
    if not name.endswith((".png", ".jpg", ".jpeg", ".webp")):
        raise ValidationError("Only .png, .jpg, .jpeg, and .webp images are allowed.")
    try:
        pos = file_obj.tell()
        img = Image.open(file_obj)
        img.verify()
        file_obj.seek(pos)
    except Exception:
        raise ValidationError("Uploaded file is not a valid image.")
