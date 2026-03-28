from flask import Blueprint, request, jsonify
from app.services.note_services import create_note

note_bp = Blueprint("note", __name__)

@note_bp.route("/notes", methods=["POST"])
def add_note():
    data = request.get_json(silent=True)

    if not data or "text" not in data:
        return jsonify({"message": "No text provided"}), 400

    result = create_note(data)

    return jsonify(result), 201
