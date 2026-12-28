import subprocess
import sys
import time
import os
import webbrowser


def main():
    print("=" * 70)
    print("  Multimodal Deepfake & Media Forensics Platform Launcher")
    print("=" * 70)

    python_exec = sys.executable
    project_root = os.path.dirname(os.path.abspath(__file__))
    frontend_dir = os.path.join(project_root, "frontend")

    print("\n[1/2] Starting FastAPI Backend Service on http://localhost:8000...")
    backend_proc = subprocess.Popen(
        [
            python_exec,
            "-m",
            "uvicorn",
            "backend.app:app",
            "--host",
            "0.0.0.0",
            "--port",
            "8000",
            "--reload",
        ],
        cwd=project_root,
    )

    time.sleep(2)

    print("\n[2/2] Starting React Cyber Command Center on http://localhost:5173...")
    frontend_cmd = "npm.cmd" if sys.platform == "win32" else "npm"
    frontend_proc = subprocess.Popen([frontend_cmd, "run", "dev"], cwd=frontend_dir)

    time.sleep(2)
    print("\n  Launching React Dashboard in your default web browser...")
    try:
        webbrowser.open("http://localhost:5173")
    except Exception:
        pass

    print("\n" + "=" * 70)
    print("  System Operational & Online!")
    print("  - React Cyber Command Center: http://localhost:5173")
    print("  - REST API & Documentation:   http://localhost:8000/docs")
    print("=" * 70)
    print("\nPress Ctrl+C to terminate all platform services.")

    try:
        backend_proc.wait()
        frontend_proc.wait()
    except KeyboardInterrupt:
        print("\nShutting down platform services...")
        backend_proc.terminate()
        frontend_proc.terminate()


if __name__ == "__main__":
    main()
