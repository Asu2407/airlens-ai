# 🌍 Airlens: Spatial AI & Air Quality Analytics Engine

A full-stack GIS and Machine Learning platform monitoring urban air quality using PostGIS, FastAPI, Gemini 2.5 AI, and React.

## 🏗️ System Architecture
* **Backend:** FastAPI, Uvicorn, Scikit-Learn (Random Forest Forecasting), Google GenAI SDK
* **Database:** PostgreSQL + PostGIS (Spatial routing & geometry queries)
* **Frontend:** React, Leaflet/Mapbox GeoJSON layers

---

## 🚀 Local Setup & Installation

### 1. Database Setup
Ensure you have PostgreSQL installed with the PostGIS extension enabled:
```sql
CREATE DATABASE airlens_db;
\c airlens_db;
CREATE EXTENSION postgis;