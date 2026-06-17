from ...database.connection import get_db_connection

def get_meals(user_id):
    connection = get_db_connection()
    cursor = connection.cursor(dictionary=True)
    try:
        cursor.execute("SELECT MealID, UserID, DATE_FORMAT(LogDate, '%Y-%m-%d') as LogDate, FoodItem, Calories, ProteinGrams, CarbsGrams, FatsGrams FROM Meals WHERE UserID = %s ORDER BY LogDate DESC", (user_id,))
        return cursor.fetchall()
    finally:
        cursor.close()
        connection.close()

def add_meal(user_id, payload):
    date = payload['date']
    food = payload['food']
    calories = int(payload.get('calories', 0))
    protein = int(payload.get('protein', 0))
    carbs = int(payload.get('carbs', 0))
    fats = int(payload.get('fats', 0))

    if calories < 0 or protein < 0 or carbs < 0 or fats < 0:
        raise ValueError("Nutritional values cannot be negative")

    connection = get_db_connection()
    cursor = connection.cursor()
    try:
        insert_query = """
            INSERT INTO Meals (UserID, LogDate, FoodItem, Calories, ProteinGrams, CarbsGrams, FatsGrams) 
            VALUES (%s, %s, %s, %s, %s, %s, %s)
        """
        values = (
            user_id, 
            date, 
            food, 
            calories,
            protein, 
            carbs, 
            fats
        )
        cursor.execute(insert_query, values)
        connection.commit()
    finally:
        cursor.close()
        connection.close()
