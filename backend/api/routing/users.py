from http.server import BaseHTTPRequestHandler
import json
from urllib.parse import urlparse, parse_qs
from ..logic import users as users_logic

class handler(BaseHTTPRequestHandler):
    def do_GET(self):
        try:
            query_params = parse_qs(urlparse(self.path).query)
            user_id = query_params.get('user_id', [None])[0]
            
            if user_id:
                user = users_logic.get_user(user_id)
                if user:
                    self.send_json_response(200, {"status": "success", "data": user})
                else:
                    self.send_json_response(404, {"status": "error", "message": "User not found"})
            else:
                users = users_logic.get_all_users()
                self.send_json_response(200, {"status": "success", "data": users})

        except Exception as e:
            self.send_json_response(500, {"status": "error", "message": str(e)})

    def do_POST(self):
        try:
            query_params = parse_qs(urlparse(self.path).query)
            action = query_params.get('action', [None])[0]
            
            content_length = int(self.headers['Content-Length'])
            payload = json.loads(self.rfile.read(content_length).decode('utf-8'))

            if action == 'login':
                user_id = payload.get('user_id')
                passcode = payload.get('passcode')
                user = users_logic.login_user(user_id, passcode)
                if user:
                    self.send_json_response(200, {"status": "success", "message": "Login successful", "data": user})
                else:
                    self.send_json_response(200, {"status": "error", "message": "Incorrect passcode"})
            
            elif action == 'update_passcode':
                user_id = payload.get('user_id')
                new_passcode = payload.get('new_passcode')
                users_logic.update_passcode(user_id, new_passcode)
                self.send_json_response(200, {"status": "success"})
            
            else:
                try:
                    msg = users_logic.save_user_profile(payload)
                    self.send_json_response(200, {"status": "success", "message": msg})
                except ValueError as ve:
                    self.send_json_response(400, {"status": "error", "message": str(ve)})

        except Exception as e:
            self.send_json_response(500, {"status": "error", "message": str(e)})

    def send_json_response(self, status, data):
        self.send_response(status)
        self.send_header('Content-type', 'application/json')
        self.end_headers()
        self.wfile.write(json.dumps(data).encode('utf-8'))
