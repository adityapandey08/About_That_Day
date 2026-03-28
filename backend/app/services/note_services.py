from datetime import datetime, timezone
from app.config.db import get_db

db = get_db()
notes_collection = db['user_notes']

def create_note(data):
    notes_collection.update_many({"tag": "latest"}, {"$set" : {"tag": "old"}})
    note = {
            "text" : data.get("text"),
            "created_at" : datetime.now(timezone.utc),
            "tag": "latest"
            }

    result = notes_collection.insert_one(note)

    return {
        "id": str(result.inserted_id),
        "message": "Note created"
    }

