from ...database.connection import get_db_connection

def get_exercises():
    connection = get_db_connection()
    cursor = connection.cursor(dictionary=True)
    try:
        cursor.execute("SELECT ExerciseID, Name, MuscleGroup FROM Exercises ORDER BY Name")
        return cursor.fetchall()
    finally:
        cursor.close()
        connection.close()

def get_workouts(user_id, days):
    connection = get_db_connection()
    cursor = connection.cursor(dictionary=True)
    try:
        if days:
            query = """
                SELECT WorkoutID, DATE_FORMAT(LogDate, '%Y-%m-%d') as LogDate, 
                    WorkoutCategory, DurationMinutes, CaloriesBurned 
                FROM Workouts 
                WHERE UserID = %s AND LogDate >= DATE_SUB(CURDATE(), INTERVAL %s DAY) 
                ORDER BY LogDate DESC, WorkoutID DESC
            """
            cursor.execute(query, (user_id, int(days)))
        else:
            query = """
                SELECT WorkoutID, DATE_FORMAT(LogDate, '%Y-%m-%d') as LogDate, 
                    WorkoutCategory, DurationMinutes, CaloriesBurned 
                FROM Workouts 
                WHERE UserID = %s 
                ORDER BY LogDate DESC, WorkoutID DESC 
                LIMIT 200
            """
            cursor.execute(query, (user_id,))
        return cursor.fetchall()
    finally:
        cursor.close()
        connection.close()

def add_exercise(name, muscle_group):
    if not name or not muscle_group:
        raise ValueError("Name and Muscle Group required")

    connection = get_db_connection()
    cursor = connection.cursor()
    try:
        cursor.execute("INSERT INTO Exercises (Name, MuscleGroup) VALUES (%s, %s)", (name, muscle_group))
        connection.commit()
    finally:
        cursor.close()
        connection.close()

def log_workout(user_id, date, category, duration, calories):
    if int(duration) < 0 or int(calories) < 0:
        raise ValueError("Workout values cannot be negative")

    connection = get_db_connection()
    cursor = connection.cursor()
    try:
        insert_query = "INSERT INTO Workouts (UserID, LogDate, WorkoutCategory, DurationMinutes, CaloriesBurned) VALUES (%s, %s, %s, %s, %s)"
        cursor.execute(insert_query, (user_id, date, category, int(duration), int(calories)))
        connection.commit()
    finally:
        cursor.close()
        connection.close()
