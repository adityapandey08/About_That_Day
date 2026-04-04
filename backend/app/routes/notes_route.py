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


@note_bp.route("/notes", methods=["GET"])
def get_notes():
    keyword = request.args.get("q", "")

    if keyword:
        notes = list(notes_collection.find(
            {"text": {"$regex": keyword, "$options": "i"}}
        ).sort("created_at", -1))
    else:
        notes = list(notes_collection.find().sort("created_at", -1))

    return jsonify([serialize(n) for n in notes]), 200
