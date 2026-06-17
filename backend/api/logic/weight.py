from ...database.connection import get_db_connection

def get_weights(user_id, days):
    connection = get_db_connection()
    cursor = connection.cursor(dictionary=True)
    try:
        if days and days != 'all':
            query = "SELECT DATE_FORMAT(LogDate, '%Y-%m-%d') as LogDate, WeightKG FROM WeightLogs WHERE UserID = %s AND LogDate >= DATE_SUB(CURDATE(), INTERVAL %s DAY) ORDER BY LogDate DESC"
            cursor.execute(query, (user_id, int(days)))
        else:
            query = "SELECT DATE_FORMAT(LogDate, '%Y-%m-%d') as LogDate, WeightKG FROM WeightLogs WHERE UserID = %s ORDER BY LogDate DESC LIMIT 100"
            cursor.execute(query, (user_id,))
            
        weights = cursor.fetchall()
        for w in weights:
            w['WeightKG'] = float(w['WeightKG'])
        return weights
    finally:
        cursor.close()
        connection.close()

def log_weight(user_id, date, weight):
    if float(weight) < 0:
        raise ValueError("Weight cannot be negative")

    connection = get_db_connection()
    cursor = connection.cursor()
    try:
        cursor.execute("SELECT 1 FROM WeightLogs WHERE UserID = %s AND LogDate = %s", (user_id, date))
        if cursor.fetchone():
            cursor.execute("UPDATE WeightLogs SET WeightKG = %s WHERE UserID = %s AND LogDate = %s", (weight, user_id, date))
        else:
            cursor.execute("INSERT INTO WeightLogs (UserID, LogDate, WeightKG) VALUES (%s, %s, %s)", (user_id, date, weight))

        cursor.execute("UPDATE Users SET WeightKG = %s WHERE UserID = %s", (weight, user_id))
        connection.commit()
    finally:
        cursor.close()
        connection.close()
