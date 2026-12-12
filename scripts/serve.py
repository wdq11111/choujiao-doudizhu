"""Local-only compressed test server. Run in the project root."""
import gzip,io
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
class Handler(SimpleHTTPRequestHandler):
 def send_head(self):
  path=Path(self.translate_path(self.path))
  if path.is_dir() and self.path.endswith('/'):path=path/'index.html'
  if path.is_file() and path.suffix in ['.html','.js','.css'] and 'gzip' in self.headers.get('Accept-Encoding',''):
   content=gzip.compress(path.read_bytes(),compresslevel=6,mtime=0)
   self.send_response(200)
   self.send_header('Content-Type',self.guess_type(str(path)))
   self.send_header('Content-Encoding','gzip')
   self.send_header('Vary','Accept-Encoding')
   self.send_header('Content-Length',str(len(content)))
   self.end_headers()
   return io.BytesIO(content)
  return super().send_head()
ThreadingHTTPServer(('127.0.0.1',8178),Handler).serve_forever()
