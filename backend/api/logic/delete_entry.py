from ...database.connection import get_db_connection

def delete_entry(user_id, entry_id, entry_type):
    if not user_id or not entry_id or not entry_type:
        raise ValueError("Missing required fields")

    if entry_type == 'meal':
        query = "DELETE FROM Meals WHERE MealID = %s AND UserID = %s"
    elif entry_type == 'workout':
        query = "DELETE FROM Workouts WHERE WorkoutID = %s AND UserID = %s"
    else:
        raise ValueError("Invalid entry type")

    connection = get_db_connection()
    cursor = connection.cursor()
    try:
        cursor.execute(query, (entry_id, user_id))
        connection.commit()
    finally:
        cursor.close()
        connection.close()
