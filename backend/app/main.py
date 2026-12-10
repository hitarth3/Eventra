from fastapi import FastAPI


def create_app(database_url: str, jwt_secret: str) -> FastAPI:
    return FastAPI(title="Eventra")
