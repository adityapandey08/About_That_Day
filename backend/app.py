from flask import Flask

app = Flask(__name__)

@app.route("/")
def index():
    return("Hello world, I'm a base server of tell_me_about_that_day")

if __name__ == "__main__":
    app.run(debug=True)