import os
import shutil
from typing import Dict, Optional


def build_audio_dataset(
    asv_base: str = r"e:\project\asvpoof-2019-dataset\LA\LA",
    output_base: Optional[str] = None,
    max_samples_per_class: Optional[int] = None,  # None for all files, or int to cap
):
    """
    Parses ASVspoof 2019 LA protocol files and organizes audio clips into:
    audio_dataset/
    ├── train/ (real/ & fake/)
    ├── validation/ (real/ & fake/)
    └── test/ (real/ & fake/)
    """
    if output_base is None:
        output_base = os.path.join(
            os.path.dirname(os.path.abspath(__file__)), "audio_dataset"
        )

    splits_map: Dict[str, Dict[str, str]] = {
        "train": {
            "flac_dir": os.path.join(asv_base, "ASVspoof2019_LA_train", "flac"),
            "protocol_file": os.path.join(
                asv_base,
                "ASVspoof2019_LA_cm_protocols",
                "ASVspoof2019.LA.cm.train.trn.txt",
            ),
            "out_dir": os.path.join(output_base, "train"),
        },
        "validation": {
            "flac_dir": os.path.join(asv_base, "ASVspoof2019_LA_dev", "flac"),
            "protocol_file": os.path.join(
                asv_base,
                "ASVspoof2019_LA_cm_protocols",
                "ASVspoof2019.LA.cm.dev.trl.txt",
            ),
            "out_dir": os.path.join(output_base, "validation"),
        },
        "test": {
            "flac_dir": os.path.join(asv_base, "ASVspoof2019_LA_eval", "flac"),
            "protocol_file": os.path.join(
                asv_base,
                "ASVspoof2019_LA_cm_protocols",
                "ASVspoof2019.LA.cm.eval.trl.txt",
            ),
            "out_dir": os.path.join(output_base, "test"),
        },
    }

    print(f"Building Audio Dataset Structure at: {output_base}")

    for split_name, config in splits_map.items():
        flac_dir = config["flac_dir"]
        proto_file = config["protocol_file"]
        out_dir = config["out_dir"]

        real_out = os.path.join(out_dir, "real")
        fake_out = os.path.join(out_dir, "fake")

        os.makedirs(real_out, exist_ok=True)
        os.makedirs(fake_out, exist_ok=True)

        if not os.path.exists(proto_file) or not os.path.exists(flac_dir):
            print(f"Skipping {split_name}: Protocol or FLAC dir not found.")
            continue

        real_count = 0
        fake_count = 0

        with open(proto_file, "r") as f:
            for line in f:
                parts = line.strip().split()
                if len(parts) < 5:
                    continue

                filename_no_ext = parts[1]
                label = parts[4].lower()  # 'bonafide' or 'spoof'

                src_file = os.path.join(flac_dir, f"{filename_no_ext}.flac")
                if not os.path.exists(src_file):
                    continue

                if label == "bonafide":
                    if max_samples_per_class and real_count >= max_samples_per_class:
                        continue
                    dst_file = os.path.join(real_out, f"{filename_no_ext}.flac")
                    if not os.path.exists(dst_file):
                        shutil.copy2(src_file, dst_file)
                    real_count += 1
                elif label == "spoof":
                    if max_samples_per_class and fake_count >= max_samples_per_class:
                        continue
                    dst_file = os.path.join(fake_out, f"{filename_no_ext}.flac")
                    if not os.path.exists(dst_file):
                        shutil.copy2(src_file, dst_file)
                    fake_count += 1

        print(
            f"[{split_name.upper()}] Real (bonafide): {real_count} | Fake (spoof): {fake_count}"
        )

    print("\nAudio Dataset Folder Structure Created Successfully!")


if __name__ == "__main__":
    build_audio_dataset()
