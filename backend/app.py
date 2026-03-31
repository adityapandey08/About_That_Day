from flask import Flask
from app.routes.notes_route import note_bp

app = Flask(__name__)
app.register_blueprint(note_bp)

@app.route("/")
def index():
    return("Hello world, I'm a base server of tell_me_about_that_day")

if __name__ == "__main__":
    app.run(debug=True)