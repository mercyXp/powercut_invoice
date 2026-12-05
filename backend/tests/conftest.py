import os
import shutil
import socket
import subprocess
import tempfile
import time
from collections.abc import Generator

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, text
from sqlalchemy.orm import Session, sessionmaker

# Ensure test environment variables before importing app
os.environ["JWT_SECRET_KEY"] = "pytest-powercut-invoice-secret-key-32-chars-min"
os.environ["ENABLE_BACKGROUND_WORKER"] = "false"
os.environ.setdefault("DATABASE_URL", "postgresql+psycopg://postgres@127.0.0.1:5432/powercut_test")
if os.environ.get("TEST_DATABASE_URL"):
    os.environ["DATABASE_URL"] = os.environ["TEST_DATABASE_URL"]
else:
    os.environ["DATABASE_URL"] = "postgresql+psycopg://postgres@127.0.0.1:5432/powercut_test"

from alembic import command
from alembic.config import Config
from app.core.rate_limit import auth_rate_limiter, sensitive_rate_limiter
from app.db.base import Base
from app.db.seed import seed_database
from app.db.session import get_db
from app.main import app


def _find_free_port() -> int:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


@pytest.fixture(scope="session")
def pg_test_url() -> Generator[str, None, None]:
    explicit = os.environ.get("TEST_DATABASE_URL")
    if explicit:
        yield explicit
        return

    pg_bin = r"C:\Program Files\PostgreSQL\18\bin"
    initdb = os.path.join(pg_bin, "initdb.exe")
    pg_ctl = os.path.join(pg_bin, "pg_ctl.exe")
    createdb = os.path.join(pg_bin, "createdb.exe")

    if not os.path.exists(initdb):
        pytest.fail("PostgreSQL 18 binaries not found and TEST_DATABASE_URL not set.")

    tmp_dir = tempfile.mkdtemp(prefix="pci_pytest_pg_")
    port = _find_free_port()
    log_file = os.path.join(tmp_dir, "pg.log")
    try:
        subprocess.run(
            [initdb, "-D", tmp_dir, "-U", "postgres", "--auth=trust", "--encoding=UTF8"],
            check=True,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.PIPE,
        )
        subprocess.run(
            [pg_ctl, "-D", tmp_dir, "-l", log_file, "-o", f"-p {port}", "start"],
            check=True,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )
        time.sleep(0.5)
        subprocess.run(
            [createdb, "-h", "127.0.0.1", "-p", str(port), "-U", "postgres", "powercut_test"],
            check=True,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.PIPE,
        )
        yield f"postgresql+psycopg://postgres@127.0.0.1:{port}/powercut_test"
    finally:
        subprocess.run(
            [pg_ctl, "-D", tmp_dir, "stop", "-m", "immediate"],
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )
        shutil.rmtree(tmp_dir, ignore_errors=True)


@pytest.fixture(scope="session")
def test_engine(pg_test_url: str):
    os.environ["DATABASE_URL"] = pg_test_url
    from app.core.config import get_settings

    get_settings.cache_clear()

    alembic_cfg = Config(os.path.join(os.path.dirname(__file__), "..", "alembic.ini"))
    alembic_cfg.set_main_option(
        "script_location", os.path.join(os.path.dirname(__file__), "..", "alembic")
    )
    alembic_cfg.set_main_option("sqlalchemy.url", pg_test_url)
    command.upgrade(alembic_cfg, "head")

    engine = create_engine(pg_test_url, pool_pre_ping=True, future=True)
    yield engine
    engine.dispose()


@pytest.fixture(autouse=True)
def reset_db(test_engine) -> Generator[Session, None, None]:
    auth_rate_limiter.reset()
    sensitive_rate_limiter.reset()

    TestingSessionLocal = sessionmaker(
        bind=test_engine, autocommit=False, autoflush=False, expire_on_commit=False
    )
    with TestingSessionLocal() as db:
        table_names = [t.name for t in reversed(Base.metadata.sorted_tables)]
        if table_names:
            db.execute(text(f"TRUNCATE TABLE {', '.join(table_names)} RESTART IDENTITY CASCADE"))
            db.commit()
        seed_database(db)

    def override_get_db():
        with TestingSessionLocal() as session:
            yield session

    app.dependency_overrides[get_db] = override_get_db
    with TestingSessionLocal() as db:
        yield db
    app.dependency_overrides.clear()


@pytest.fixture()
def client() -> Generator[TestClient, None, None]:
    with TestClient(app) as c:
        yield c


def auth_headers(client: TestClient, email: str, password: str) -> dict[str, str]:
    resp = client.post("/api/v1/auth/login", json={"email": email, "password": password})
    assert resp.status_code == 200, resp.text
    token = resp.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}
