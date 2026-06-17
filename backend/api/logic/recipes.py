from ...database.connection import get_db_connection

def get_recipes(user_id):
    connection = get_db_connection()
    cursor = connection.cursor(dictionary=True)
    try:
        cursor.execute("SELECT RecipeID, RecipeName, Calories, ProteinGrams, CarbsGrams, FatsGrams FROM Recipes WHERE UserID = %s", (user_id,))
        return cursor.fetchall()
    finally:
        cursor.close()
        connection.close()

def add_recipe(user_id, payload):
    recipe_name = payload['recipe_name']
    calories = int(payload['calories'])
    protein = int(payload.get('protein', 0))
    carbs = int(payload.get('carbs', 0))
    fats = int(payload.get('fats', 0))

    connection = get_db_connection()
    cursor = connection.cursor()
    try:
        insert_query = "INSERT INTO Recipes (UserID, RecipeName, Calories, ProteinGrams, CarbsGrams, FatsGrams) VALUES (%s, %s, %s, %s, %s, %s)"
        cursor.execute(insert_query, (user_id, recipe_name, calories, protein, carbs, fats))
        connection.commit()
    finally:
        cursor.close()
        connection.close()
