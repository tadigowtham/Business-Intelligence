import os
from datetime import date, datetime
from decimal import Decimal
import mysql.connector
from mysql.connector import Error
from dotenv import load_dotenv

load_dotenv(os.path.join(os.path.dirname(__file__), ".env"))


def get_db_config():
    """Return MySQL connection parameters from environment variables."""
    return {
        "host": os.getenv("DB_HOST", "localhost"),
        "port": int(os.getenv("DB_PORT", "3306")),
        "user": os.getenv("DB_USER", "root"),
        "password": os.getenv("DB_PASSWORD", "student"),
        "database": os.getenv("DB_NAME", "business_intelligence_db"),
    }


def get_connection():
    """Open and return a new MySQL database connection."""
    config = get_db_config()
    return mysql.connector.connect(**config)


def serialize_row(row):
    """Convert MySQL types (Decimal, date, datetime) into JSON-safe values."""
    if row is None:
        return None
    serialized = {}
    for key, value in row.items():
        if isinstance(value, Decimal):
            serialized[key] = float(value)
        elif isinstance(value, datetime):
            serialized[key] = value.strftime("%Y-%m-%d %H:%M:%S")
        elif isinstance(value, date):
            serialized[key] = value.strftime("%Y-%m-%d")
        else:
            serialized[key] = value
    return serialized


def query_all(sql, params=None):
    """Execute a SELECT query and return all rows as serialized dicts."""
    conn = None
    cursor = None
    try:
        conn = get_connection()
        cursor = conn.cursor(dictionary=True)
        cursor.execute(sql, params or ())
        rows = cursor.fetchall()
        return [serialize_row(row) for row in rows]
    finally:
        if cursor:
            cursor.close()
        if conn:
            conn.close()


def query_one(sql, params=None):
    """Execute a SELECT query and return a single serialized dict or None."""
    conn = None
    cursor = None
    try:
        conn = get_connection()
        cursor = conn.cursor(dictionary=True)
        cursor.execute(sql, params or ())
        row = cursor.fetchone()
        return serialize_row(row)
    finally:
        if cursor:
            cursor.close()
        if conn:
            conn.close()


def execute_query(sql, params=None):
    """Execute an INSERT, UPDATE, or DELETE query and return lastrowid & rowcount."""
    conn = None
    cursor = None
    try:
        conn = get_connection()
        cursor = conn.cursor()
        cursor.execute(sql, params or ())
        conn.commit()
        return {
            "lastrowid": cursor.lastrowid,
            "rowcount": cursor.rowcount,
        }
    except Error:
        if conn:
            conn.rollback()
        raise
    finally:
        if cursor:
            cursor.close()
        if conn:
            conn.close()


def check_db_health():
    """Verify database connectivity for the health endpoint."""
    conn = None
    cursor = None
    try:
        conn = get_connection()
        cursor = conn.cursor()
        cursor.execute("SELECT 1")
        cursor.fetchone()
        return True, "Connected to MySQL successfully."
    except Error as exc:
        return False, str(exc)
    finally:
        if cursor:
            cursor.close()
        if conn:
            conn.close()
