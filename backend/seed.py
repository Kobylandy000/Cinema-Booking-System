from datetime import datetime, timedelta
from pathlib import Path
import secrets
from werkzeug.security import generate_password_hash

ADMIN = "admin@kesh.local"
from .media import FILMS as CATALOG
FILMS = [(m['en'], m['kk'], m['ru'], m['genre'], m['minutes'], m['age'], i + 6,
          m['plot_en'], m['plot_kk'], m['plot_ru']) for i, m in enumerate(CATALOG)]


def reset_admin(db):
    password = secrets.token_urlsafe(12) + "Aa1!"
    db.execute("""INSERT INTO users(name,email,password_hash,role) VALUES(?,?,?,'admin')
        ON CONFLICT(email) DO UPDATE SET password_hash=excluded.password_hash, role='admin',epoch=epoch+1""",
               ('Admin', ADMIN, generate_password_hash(password)))
    print(f"\nADMIN   {ADMIN}\nPASSWORD   {password}\nSave this password. Change it in Profile.\n", flush=True)


def upgrade(db, schema, stamp):
    # Rebuild the old CHECK constraint without changing movie or booking IDs.
    ddl = schema.split('CREATE TABLE IF NOT EXISTS movies', 1)[1].split(';', 1)[0]
    db.execute('CREATE TABLE movies_v2' + ddl)
    db.execute('INSERT INTO movies_v2 SELECT * FROM movies')
    db.execute('DROP TABLE movies')
    db.execute('ALTER TABLE movies_v2 RENAME TO movies')
    db.executemany("INSERT INTO movies VALUES(NULL,?,?,?,?,?,?,?,?,?,?)", FILMS[26:])
    # Only replace future demo slots. Keep all linked tickets, even cancelled ones.
    db.execute("""DELETE FROM screenings WHERE movie_id BETWEEN 1 AND 26
        AND cinema_id IN (1,2) AND hall=movie_id AND price=2000
        AND starts>? AND substr(starts,12) IN (
            printf('%02d:30',11+(movie_id+cinema_id)%4),
            printf('%02d:30',18+(movie_id+cinema_id)%4))
        AND NOT EXISTS(SELECT 1 FROM bookings WHERE screening_id=screenings.id)""", (stamp,))


def initialize(db):
    schema = Path(__file__).with_name("schema.sql").read_text(encoding="utf-8")
    db.executescript(schema)
    now = datetime.now()
    stamp = now.isoformat(timespec='minutes')
    db.execute('PRAGMA foreign_keys=OFF')
    try:
        with db:
            db.execute('BEGIN IMMEDIATE')
            version = db.execute('PRAGMA user_version').fetchone()[0]
            if version == 0:
                reset_admin(db)
                db.executemany("INSERT INTO movies VALUES(NULL,?,?,?,?,?,?,?,?,?,?)", FILMS)
                db.executemany("INSERT INTO cinemas VALUES(NULL,?,?)",
                               [('Arman Park', 'Almaty, Abai 18'), ('Saryarka', 'Almaty, Dostyk 74')])
            elif version == 1:
                upgrade(db, schema, stamp)
            db.execute("CREATE TABLE IF NOT EXISTS programme_days (day TEXT PRIMARY KEY)")
            if version < 2:
                db.execute('PRAGMA user_version=2')
            extend(db, now, stamp)
            if db.execute('PRAGMA foreign_key_check').fetchone():
                raise ValueError('Invalid booking references')
    finally:
        db.execute('PRAGMA foreign_keys=ON')


def extend(db, now, stamp):
    movies = db.execute('SELECT id,art,minutes FROM movies ORDER BY id').fetchall()
    venues = db.execute('SELECT id FROM cinemas WHERE id<=2').fetchall()
    for offset in range(14):
        date = (now + timedelta(days=offset)).date()
        if not db.execute('INSERT OR IGNORE INTO programme_days VALUES(?)', (date.isoformat(),)).rowcount:
            continue
        # A stable permutation of 42 titles, sliding by ten positions per day.
        for mid, art, minutes in movies:
            if not 6 <= art < 48 or mid > 99 or ((art - 6) * 17 - date.toordinal() * 10) % 42 >= 20:
                continue
            for (cid,) in venues:
                for slot in range(2):
                    hour = (11 if slot == 0 else 18) + (mid + cid) % 4
                    start = f"{date}T{hour:02d}:30"
                    if start <= stamp:
                        continue
                    db.execute("""INSERT INTO screenings
                        SELECT NULL,?,?,?,?,?,? WHERE NOT EXISTS (
                        SELECT 1 FROM screenings s JOIN movies m ON s.movie_id=m.id
                        WHERE s.cinema_id=? AND s.hall=? AND datetime(s.starts)<datetime(?,'+'||?||' minutes')
                        AND datetime(s.starts,'+'||m.minutes||' minutes')>datetime(?))""",
                        (mid, cid, mid, start, 2000, ['kk', 'en', 'ru'][(mid + cid + slot + date.toordinal()) % 3],
                         cid, mid, start, minutes, start))