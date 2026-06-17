from http.server import HTTPServer, BaseHTTPRequestHandler
import importlib
import os
import sys

# Add the project root (parent of fitness_tracker) to sys.path
root_path = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
if root_path not in sys.path:
    sys.path.append(root_path)

class MainHandler(BaseHTTPRequestHandler):
    def do_GET(self):
        self.route()

    def do_POST(self):
        self.route()

    def route(self):
        # Basic routing logic to map /api/x to fitness_tracker/backend/api/x.py
        path = self.path.split('?')[0]
        if path.startswith('/api/'):
            module_name = path.replace('/api/', '')
            try:
                # Dynamically import the handler module from the api routing package
                module = importlib.import_module(f'fitness_tracker.backend.api.routing.{module_name}')
                # Instantiate the handler class from the module
                # We need to pass the request and other info to the sub-handler
                handler_inst = module.handler(self.request, self.client_address, self.server)
                return
            except Exception as e:
                self.send_response(404)
                self.end_headers()
                self.wfile.write(f"Module error: {str(e)}".encode())
        else:
            # Serve frontend files
            self.serve_static()

    def serve_static(self):
        # Placeholder for static file serving logic
        pass

def run(server_class=HTTPServer, handler_class=MainHandler, port=8000):
    server_address = ('', port)
    httpd = server_class(server_address, handler_class)
    print(f"Starting server on port {port}...")
    httpd.serve_forever()

if __name__ == "__main__":
    run()
