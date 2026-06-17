from ...database.connection import get_db_connection

def get_active_routine(user_id):
    connection = get_db_connection()
    cursor = connection.cursor(dictionary=True)
    try:
        cursor.execute("SELECT RoutineID, RoutineName FROM Routines WHERE UserID = %s AND IsActive = TRUE LIMIT 1", (user_id,))
        routine = cursor.fetchone()

        if not routine:
            return None

        cursor.execute("SELECT DayID, DayName, DayOrder FROM RoutineDays WHERE RoutineID = %s ORDER BY DayOrder", (routine['RoutineID'],))
        days = cursor.fetchall()

        for day in days:
            query = """
                SELECT re.TargetSets, re.TargetReps, e.Name as ExerciseName, e.MuscleGroup 
                FROM RoutineExercises re
                JOIN Exercises e ON re.ExerciseID = e.ExerciseID
                WHERE re.DayID = %s
            """
            cursor.execute(query, (day['DayID'],))
            day['exercises'] = cursor.fetchall()

        routine['days'] = days
        return routine
    finally:
        cursor.close()
        connection.close()

def create_and_activate_routine(user_id, routine_name, days):
    connection = get_db_connection()
    cursor = connection.cursor()
    try:
        cursor.execute("UPDATE Routines SET IsActive = FALSE WHERE UserID = %s", (user_id,))
        cursor.execute("INSERT INTO Routines (UserID, RoutineName, IsActive) VALUES (%s, %s, TRUE)", (user_id, routine_name))
        routine_id = cursor.lastrowid

        for day_index, day in enumerate(days):
            cursor.execute("INSERT INTO RoutineDays (RoutineID, DayName, DayOrder) VALUES (%s, %s, %s)", (routine_id, day['day_name'], day_index + 1))
            day_id = cursor.lastrowid
            for ex in day.get('exercises', []):
                if int(ex['sets']) < 0:
                    raise ValueError("Sets cannot be negative")
                cursor.execute("INSERT INTO RoutineExercises (DayID, ExerciseID, TargetSets, TargetReps) VALUES (%s, %s, %s, %s)", (day_id, ex['exercise_id'], ex['sets'], ex['reps']))

        connection.commit()
    except Exception as e:
        connection.rollback()
        raise e
    finally:
        cursor.close()
        connection.close()
