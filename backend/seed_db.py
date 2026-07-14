import os
import psycopg2
from datetime import datetime, timedelta
import random

# Database Configuration (Update password if you changed it from 'postgres')
DB_HOST = os.getenv("DB_HOST", "localhost")
DB_NAME = os.getenv("DB_NAME", "airlens_db")
DB_USER = os.getenv("DB_USER", "postgres")
DB_PASSWORD = os.getenv("DB_PASSWORD", "Aashish2819y")

def seed_database():
    try:
        # Connect to PostgreSQL
        conn = psycopg2.connect(
            host=DB_HOST,
            database=DB_NAME,
            user=DB_USER,
            password=DB_PASSWORD
        )
        conn.autocommit = True
        cursor = conn.cursor()
        
        print("Connecting to database and enabling PostGIS extension...")
        cursor.execute("CREATE EXTENSION IF NOT EXISTS postgis;")
        
        print("Creating tables...")
        # Create Wards table with spatial geometry tracking
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS wards (
                id SERIAL PRIMARY KEY,
                name VARCHAR(100) NOT NULL,
                geom GEOMETRY(Polygon, 4326)
            );
        """)
        
        # Create AQI Metrics table
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS aqi_metrics (
                id SERIAL PRIMARY KEY,
                ward_id INT REFERENCES wards(id) ON DELETE CASCADE,
                timestamp TIMESTAMP NOT NULL,
                aqi INT NOT NULL,
                pm25 FLOAT NOT NULL,
                pm10 FLOAT NOT NULL,
                is_forecast BOOLEAN DEFAULT FALSE
            );
        """)
        
        # Create Weather Data table
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS weather_data (
                id SERIAL PRIMARY KEY,
                ward_id INT REFERENCES wards(id) ON DELETE CASCADE,
                timestamp TIMESTAMP NOT NULL,
                temperature FLOAT NOT NULL,
                humidity FLOAT NOT NULL,
                is_forecast BOOLEAN DEFAULT FALSE
            );
        """)
        
        # Safety check to avoid double-seeding
        cursor.execute("SELECT COUNT(*) FROM wards;")
        if cursor.fetchone()[0] > 0:
            print("Database has already been seeded!")
            return
            
        print("Seeding Bengaluru Wards coordinates...")
        # Mock geometric boundary polygons for 5 sample Bengaluru Wards
        wards_data = [
            ("Koramangala", "ST_GeomFromText('POLYGON((77.61 12.93, 77.63 12.93, 77.63 12.91, 77.61 12.91, 77.61 12.93))', 4326)"),
            ("Indiranagar", "ST_GeomFromText('POLYGON((77.63 12.98, 77.65 12.98, 77.65 12.96, 77.63 12.96, 77.63 12.98))', 4326)"),
            ("Whitefield", "ST_GeomFromText('POLYGON((77.73 12.97, 77.76 12.97, 77.76 12.95, 77.73 12.95, 77.73 12.97))', 4326)"),
            ("Jayanagar", "ST_GeomFromText('POLYGON((77.57 12.94, 77.59 12.94, 77.59 12.92, 77.57 12.92, 77.57 12.94))', 4326)"),
            ("Electronic City", "ST_GeomFromText('POLYGON((77.66 12.86, 77.69 12.86, 77.69 12.83, 77.66 12.83, 77.66 12.86))', 4326)")
        ]
        
        ward_ids = []
        for name, geom_sql in wards_data:
            cursor.execute(f"INSERT INTO wards (name, geom) VALUES (%s, {geom_sql}) RETURNING id;", (name,))
            ward_ids.append(cursor.fetchone()[0])
            
        print("Generating historical and predictive forecast timeline datasets...")
        now = datetime.now()
        
        historical_timestamps = [now - timedelta(hours=i) for i in range(1, 24 * 7 + 1)]
        forecast_timestamps = [now + timedelta(hours=i) for i in range(24 * 3)]
        
        for ward_id in ward_ids:
            # Populate History (Past 7 Days)
            for ts in historical_timestamps:
                aqi = random.randint(40, 160)
                pm25 = round(aqi * 0.4 + random.uniform(5, 15), 2)
                pm10 = round(aqi * 0.8 + random.uniform(10, 30), 2)
                cursor.execute(
                    "INSERT INTO aqi_metrics (ward_id, timestamp, aqi, pm25, pm10, is_forecast) VALUES (%s, %s, %s, %s, %s, FALSE);",
                    (ward_id, ts, aqi, pm25, pm10)
                )
                cursor.execute(
                    "INSERT INTO weather_data (ward_id, timestamp, temperature, humidity, is_forecast) VALUES (%s, %s, %s, %s, FALSE);",
                    (ward_id, ts, round(random.uniform(22.0, 34.0), 1), round(random.uniform(50.0, 85.0), 1))
                )
                
            # Populate Forecast (Next 72 Hours)
            for ts in forecast_timestamps:
                aqi = random.randint(50, 140)
                pm25 = round(aqi * 0.4 + random.uniform(5, 12), 2)
                pm10 = round(aqi * 0.8 + random.uniform(10, 25), 2)
                cursor.execute(
                    "INSERT INTO aqi_metrics (ward_id, timestamp, aqi, pm25, pm10, is_forecast) VALUES (%s, %s, %s, %s, %s, TRUE);",
                    (ward_id, ts, aqi, pm25, pm10)
                )
                cursor.execute(
                    "INSERT INTO weather_data (ward_id, timestamp, temperature, humidity, is_forecast) VALUES (%s, %s, %s, %s, TRUE);",
                    (ward_id, ts, round(random.uniform(23.0, 33.0), 1), round(random.uniform(55.0, 80.0), 1))
                )
                
        print("🎉 Success! The spatial database is fully built and populated.")
        cursor.close()
        conn.close()
        
    except Exception as e:
        print(f"❌ Connection error: {e}")
        print("Ensure pgAdmin is running, 'airlens_db' is created, and your password matches.")

if __name__ == "__main__":
    seed_database()