from http.server import BaseHTTPRequestHandler
import json
from urllib.parse import urlparse, parse_qs
from ..logic import workouts as workouts_logic

class handler(BaseHTTPRequestHandler):
    def do_GET(self):
        try:
            query_params = parse_qs(urlparse(self.path).query)
            action = query_params.get('action', [None])[0]

            if action == 'exercises':
                data = workouts_logic.get_exercises()
            else:
                user_id = query_params.get('user_id', ['1'])[0]
                days = query_params.get('days', [None])[0]
                data = workouts_logic.get_workouts(user_id, days)

            self.send_json_response(200, {"status": "success", "data": data})

        except Exception as e:
            self.send_json_response(500, {"status": "error", "message": str(e)})

    def do_POST(self):
        try:
            query_params = parse_qs(urlparse(self.path).query)
            action = query_params.get('action', [None])[0]
            
            content_length = int(self.headers['Content-Length'])
            payload = json.loads(self.rfile.read(content_length).decode('utf-8'))

            if action == 'add_exercise':
                name = payload.get('name')
                muscle_group = payload.get('muscle_group')
                try:
                    workouts_logic.add_exercise(name, muscle_group)
                    return self.send_json_response(200, {"status": "success", "message": "Exercise added!"})
                except ValueError as ve:
                    return self.send_json_response(400, {"status": "error", "message": str(ve)})

            user_id = payload.get('user_id')
            date = payload.get('date')
            category = payload.get('category')
            duration = payload.get('duration')
            calories = payload.get('calories')

            try:
                workouts_logic.log_workout(user_id, date, category, duration, calories)
                self.send_json_response(200, {"status": "success", "message": "Workout inserted!"})
            except ValueError as ve:
                self.send_json_response(400, {"status": "error", "message": str(ve)})

        except Exception as e:
            self.send_json_response(500, {"status": "error", "message": str(e)})

    def send_json_response(self, status, data):
        self.send_response(status)
        self.send_header('Content-type', 'application/json')
        self.end_headers()
        self.wfile.write(json.dumps(data).encode('utf-8'))
