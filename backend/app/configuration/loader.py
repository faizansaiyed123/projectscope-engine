import json
import re
from functools import lru_cache
from pathlib import Path

from .models import CompanyConfig

CONFIGURATION_DIRECTORY = Path(__file__).resolve().parent.parent / "configurations"
CONFIGURATION_ID_PATTERN = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*$")


@lru_cache(maxsize=32)
def load_configuration(configuration_id: str) -> CompanyConfig:
    if not CONFIGURATION_ID_PATTERN.fullmatch(configuration_id):
        raise FileNotFoundError(configuration_id)

    path = CONFIGURATION_DIRECTORY / f"{configuration_id}.json"
    if not path.is_file():
        raise FileNotFoundError(configuration_id)

    with path.open("r", encoding="utf-8") as config_file:
        payload = json.load(config_file)

    configuration = CompanyConfig.model_validate(payload)
    if configuration.id != configuration_id:
        raise ValueError("Configuration ID does not match its file name.")
    return configuration
