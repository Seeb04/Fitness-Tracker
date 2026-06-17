from ...database.connection import get_db_connection

def calculate_bmr(weight, height, age, gender):
    """Mifflin-St Jeor Equation"""
    try:
        w, h, a = float(weight), float(height), int(age)
        offset = 5 if gender == 'M' else -161
        return round((10 * w) + (6.25 * h) - (5 * a) + offset)
    except:
        return 0

def calculate_target_calories(bmr, goal, manual_target=None):
    if manual_target and str(manual_target).strip():
        return int(manual_target)
    offset = -500 if goal == 'Cut' else 500 if goal == 'Bulk' else 0
    return round(bmr * 1.2) + offset

def get_user(user_id):
    connection = get_db_connection()
    cursor = connection.cursor(dictionary=True)
    try:
        query = "SELECT UserID, Username, Age, WeightKG, HeightCM, Gender, FitnessGoal, CalculatedBMR, TargetCalories FROM Users WHERE UserID = %s"
        cursor.execute(query, (user_id,))
        user = cursor.fetchone()
        if user:
            if user.get('WeightKG') is not None:
                user['WeightKG'] = float(user['WeightKG'])
            if user.get('HeightCM') is not None:
                user['HeightCM'] = float(user['HeightCM'])
        return user
    finally:
        cursor.close()
        connection.close()

def get_all_users():
    connection = get_db_connection()
    cursor = connection.cursor(dictionary=True)
    try:
        cursor.execute("SELECT UserID, Username FROM Users ORDER BY Username")
        return cursor.fetchall()
    finally:
        cursor.close()
        connection.close()

def login_user(user_id, passcode):
    connection = get_db_connection()
    cursor = connection.cursor(dictionary=True)
    try:
        cursor.execute("SELECT UserID, Username FROM Users WHERE UserID = %s AND Passcode = %s", (user_id, passcode))
        return cursor.fetchone()
    finally:
        cursor.close()
        connection.close()

def update_passcode(user_id, new_passcode):
    connection = get_db_connection()
    cursor = connection.cursor()
    try:
        cursor.execute("UPDATE Users SET Passcode = %s WHERE UserID = %s", (new_passcode, user_id))
        connection.commit()
    finally:
        cursor.close()
        connection.close()

def save_user_profile(payload):
    user_id = payload.get('user_id')
    age = int(payload.get('age', 0))
    weight = float(payload.get('weight', 0))
    height = float(payload.get('height', 0))
    gender = payload.get('gender')
    goal = payload.get('goal')
    manual_target = payload.get('manualTarget')
    username = payload.get('username')
    passcode = payload.get('passcode')

    if age < 0 or weight < 0 or height < 0:
        raise ValueError("Biometric values cannot be negative")

    bmr = calculate_bmr(weight, height, age, gender)
    target = calculate_target_calories(bmr, goal, manual_target)

    connection = get_db_connection()
    cursor = connection.cursor()
    try:
        if user_id:
            query = "UPDATE Users SET Age = %s, WeightKG = %s, HeightCM = %s, Gender = %s, FitnessGoal = %s, CalculatedBMR = %s, TargetCalories = %s, Username = %s WHERE UserID = %s"
            values = (age, weight, height, gender, goal, bmr, target, username or 'User', user_id)
            msg = "Profile updated!"
        else:
            query = "INSERT INTO Users (Username, Age, WeightKG, HeightCM, Gender, FitnessGoal, CalculatedBMR, TargetCalories, Passcode) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)"
            values = (username or 'New User', age, weight, height, gender, goal, bmr, target, passcode or '0000')
            msg = "New profile created!"
        
        cursor.execute(query, values)
        connection.commit()
        return msg
    finally:
        cursor.close()
        connection.close()
