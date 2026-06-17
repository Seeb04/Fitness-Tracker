from .connection import get_db_connection

class DatabaseManager:
    """Foundational logic for database operations based on existing patterns."""
    
    def __init__(self):
        self.connection = None

    def connect(self):
        if not self.connection or not self.connection.is_connected():
            self.connection = get_db_connection()
        return self.connection

    def execute_query(self, query, params=None, dictionary=True):
        conn = self.connect()
        cursor = conn.cursor(dictionary=dictionary)
        try:
            cursor.execute(query, params or ())
            if query.strip().upper().startswith("SELECT"):
                return cursor.fetchall()
            else:
                conn.commit()
                return cursor.rowcount
        finally:
            cursor.close()

    def close(self):
        if self.connection and self.connection.is_connected():
            self.connection.close()

db_manager = DatabaseManager()
