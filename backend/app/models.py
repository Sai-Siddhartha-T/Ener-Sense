from sqlalchemy import JSON, Column, Date, Float, ForeignKey, Integer, String
from sqlalchemy.orm import DeclarativeBase


class Base(DeclarativeBase):
    pass


class Role(Base):
    __tablename__ = "roles"
    name = Column(String, primary_key=True)


class Household(Base):
    __tablename__ = "households"
    id = Column(String, primary_key=True)
    bills = Column(JSON, nullable=False)


class User(Base):
    __tablename__ = "users"
    name = Column(String, primary_key=True)
    role = Column(ForeignKey("roles.name"), nullable=False)
    household = Column(ForeignKey("households.id"))
    password = Column(String, nullable=True)
    google_sub = Column(String, unique=True, index=True)


class Login(Base):
    __tablename__ = "sessions"
    token = Column(String, primary_key=True)
    user = Column(ForeignKey("users.name"), nullable=False)
    expires = Column(Float, nullable=False)


class City(Base):
    __tablename__ = "cities"
    name = Column(String, primary_key=True)


class Station(Base):
    __tablename__ = "stations"
    id = Column(String, primary_key=True)
    city = Column(ForeignKey("cities.name"), nullable=False)


class Reading(Base):
    __tablename__ = "readings"
    station = Column(ForeignKey("stations.id"), primary_key=True)
    day = Column(Date, primary_key=True)
    values_json = Column(JSON, nullable=False)


class Sustainability(Base):
    __tablename__ = "sustainability"
    station = Column(ForeignKey("stations.id"), primary_key=True)
    day = Column(Date, primary_key=True)
    renewable_mwh = Column(Float)
    emissions_kg = Column(Float)


class Maintenance(Base):
    __tablename__ = "maintenance"
    id = Column(Integer, primary_key=True)
    station = Column(ForeignKey("stations.id"), nullable=False, index=True)
    due = Column(Date, nullable=False)
    completed = Column(Date)
    note = Column(String, nullable=False)


class Anomaly(Base):
    __tablename__ = "anomalies"
    id = Column(String, primary_key=True)
    station = Column(ForeignKey("stations.id"), nullable=False)
    day = Column(Date, nullable=False)
    details = Column(JSON, nullable=False)


class Alert(Base):
    __tablename__ = "alerts"
    id = Column(ForeignKey("anomalies.id"), primary_key=True)
    status = Column(String, nullable=False)
    actor = Column(ForeignKey("users.name"))


class Forecast(Base):
    __tablename__ = "forecasts"
    id = Column(String, primary_key=True)
    request = Column(JSON, nullable=False)
    output = Column(JSON, nullable=False)


class Evaluation(Base):
    __tablename__ = "model_evaluations"
    forecast = Column(ForeignKey("forecasts.id"), primary_key=True)
    model = Column(String, primary_key=True)
    metrics = Column(JSON, nullable=False)


class Report(Base):
    __tablename__ = "reports"
    id = Column(Integer, primary_key=True)
    created = Column(Float, nullable=False)
    actor = Column(ForeignKey("users.name"), nullable=False)
    filters = Column(JSON, nullable=False)
