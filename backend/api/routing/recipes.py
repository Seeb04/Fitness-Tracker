from http.server import BaseHTTPRequestHandler
import json
from urllib.parse import urlparse, parse_qs
from ..logic import recipes as recipes_logic

class handler(BaseHTTPRequestHandler):
    def do_GET(self):
        try:
            query_params = parse_qs(urlparse(self.path).query)
            user_id = query_params.get('user_id', ['1'])[0]

            recipes = recipes_logic.get_recipes(user_id)
            self.send_json_response(200, {"status": "success", "data": recipes})

        except Exception as e:
            self.send_json_response(500, {"status": "error", "message": str(e)})

    def do_POST(self):
        try:
            content_length = int(self.headers['Content-Length'])
            payload = json.loads(self.rfile.read(content_length).decode('utf-8'))
            user_id = payload.get('user_id', 1)

            recipes_logic.add_recipe(user_id, payload)
            self.send_json_response(200, {"status": "success", "message": "Recipe added!"})

        except Exception as e:
            self.send_json_response(500, {"status": "error", "message": str(e)})

    def send_json_response(self, status, data):
        self.send_response(status)
        self.send_header('Content-type', 'application/json')
        self.end_headers()
        self.wfile.write(json.dumps(data).encode('utf-8'))
