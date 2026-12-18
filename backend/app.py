"""Local, same-origin JSON API and React static files."""
from datetime import datetime, timedelta
from functools import wraps
from pathlib import Path
import re
import secrets
import sqlite3
import os
import smtplib
import ssl
from email.message import EmailMessage
from flask import Flask, g, request, session, jsonify
from werkzeug.security import check_password_hash, generate_password_hash
from werkzeug.exceptions import HTTPException
from .seed import initialize, ADMIN

ROOT = Path(__file__).resolve().parents[1]
ROW_COUNTS = {
    'A': 15,
    'B': 15,
    'C': 15,
    'D': 15,
    'E': 15,
    'F': 15,
    'G': 12,
    'H': 8
}

SEATS = [
    row + str(n)
    for row, count in ROW_COUNTS.items()
    for n in range(1, count + 1)
]
GENRES = (
    "Sci-fi", "Action", "Adventure", "Romance", "Thriller",
    "Animation", "Drama", "Comedy", "Horror", "Family", "Crime"
)
FIELDS = {
    "movies": ("en", "kk", "ru", "genre", "minutes", "age", "art", "plot_en", "plot_kk", "plot_ru"),
    "cinemas": ("name", "address"),
    "screenings": ("movie_id", "cinema_id", "hall", "starts", "price", "audio")
}
PASSWORD_RE = re.compile(r'^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,128}$')


def connect(path):
    db = sqlite3.connect(path, timeout=8)
    db.row_factory = sqlite3.Row
    db.execute("PRAGMA foreign_keys=ON")
    return db


class Problem(Exception):
    def __init__(self, message="Invalid input", status=400):
        self.message, self.status = message, status


def require(ok, message="Invalid input", status=400):
    if not ok:
        raise Problem(message, status)


def body():
    obj = request.get_json(silent=True)
    require(type(obj) is dict)
    return obj


def field(data, key, length=80):
    val = data.get(key)
    require(isinstance(val, str) and 0 < len(val.strip()) <= length and '\x00' not in val)
    return val.strip()


def number(data, key, low=1, high=2147483647):
    val = data.get(key)
    require(type(val) is int and low <= val <= high)
    return val


def password(d):
    p = d.get("password")
    require(
        isinstance(p, str) and bool(PASSWORD_RE.match(p)),
        "Use 8 to 128 characters with uppercase, lowercase, number, and symbol",
    )
    return p


def one(query, params=()):
    row = g.db.execute(query, params).fetchone()
    require(row is not None, "Not found", 404)
    return dict(row)


def rows(query, params=()):
    return [dict(r) for r in g.db.execute(query, params)]


def now():
    return datetime.now().isoformat(timespec='minutes')


def private(fn):
    @wraps(fn)
    def check(*args, **kwargs):
        require(g.user, "Please sign in", 401)
        return fn(*args, **kwargs)
    return check


def validate(kind, d, pk):
    if kind == 'cinemas':
        return field(d, "name", 50), field(d, "address", 140)
    if kind == 'movies':
        selected_genres = [
            item.strip()
            for item in field(d, 'genre', 200).split(',')
            if item.strip()
        ]
        require(
            len(selected_genres) > 0
            and all(item in GENRES for item in selected_genres)
        )
        movie_genres = ', '.join(dict.fromkeys(selected_genres))
        minutes = number(d, 'minutes', 1, 300)
        if pk:
            prev = one("SELECT minutes FROM movies WHERE id=?", (pk,))
            if minutes != prev['minutes']:
                require(
                    not g.db.execute("SELECT 1 FROM screenings WHERE movie_id=?", (pk,)).fetchone(),
                    "This item is in use", 409
                )
        return (
            *(field(d, k, 65) for k in ('en', 'kk', 'ru')),
            movie_genres,
            minutes,
            number(d, 'age', 0, 21),
            number(d, 'art', 0, 47),
            *(field(d, 'plot_' + k, 450) for k in ('en', 'kk', 'ru'))
        )
    mid, cid, hall = number(d, 'movie_id'), number(d, 'cinema_id'), number(d, 'hall', 1, 99)
    movie = one('SELECT minutes FROM movies WHERE id=?', (mid,))
    one('SELECT id FROM cinemas WHERE id=?', (cid,))
    date = field(d, 'starts', 16)
    try:
        start = datetime.strptime(date, '%Y-%m-%dT%H:%M')
        stop = start + timedelta(minutes=movie['minutes'])
    except (ValueError, OverflowError):
        raise Problem()
    require(date == start.isoformat(timespec='minutes') and date > now(), 'Choose a future time')
    require(d.get('audio') in ('en', 'kk', 'ru'))
    if pk:
        require(
            not g.db.execute("SELECT 1 FROM bookings WHERE screening_id=?", (pk,)).fetchone(),
            "This item is in use", 409
        )
    overlap = g.db.execute(
        """SELECT 1 FROM screenings s JOIN movies m ON m.id=s.movie_id
        WHERE s.cinema_id=? AND hall=? AND s.id!=? AND s.starts<?
        AND datetime(s.starts,'+'||m.minutes||' minutes') > datetime(?)""",
        (cid, hall, pk or 0, stop.isoformat(timespec='minutes'), date)
    ).fetchone()
    require(not overlap, 'The hall is busy at this time', 409)
    return mid, cid, hall, date, number(d, 'price', 1, 999999), d['audio']


def create_app(folder=None):
    folder = Path(folder or ROOT / 'data')
    folder.mkdir(parents=True, exist_ok=True)
    secret = folder / 'key'
    if not secret.exists():
        secret.write_bytes(secrets.token_bytes(32))
    app = Flask(__name__, static_folder=str(ROOT / 'dist'), static_url_path='')
    app.config.update(
        DATABASE=folder / 'cinema.sqlite3',
        SECRET_KEY=secret.read_bytes(),
        MAX_CONTENT_LENGTH=32768,
        SESSION_COOKIE_NAME="kesh_session",
        SESSION_COOKIE_SAMESITE="Strict",
        SESSION_COOKIE_HTTPONLY=True,
        TRUSTED_HOSTS=['localhost', '127.0.0.1']
    )
    from .media import install
    install(app, folder)
    db = connect(app.config['DATABASE'])
    try:
        initialize(db)
        # Safe migrations for booking and cashback columns
        for col, definition in [
            ('payment_method', "TEXT DEFAULT 'card'"),
            ('cashback_used', "INTEGER DEFAULT 0"),
            ('cashback_earned', "INTEGER DEFAULT 0"),
            ('guest_email', "TEXT"),
        ]:
            try:
                db.execute(f"ALTER TABLE bookings ADD COLUMN {col} {definition}")
            except sqlite3.OperationalError:
                pass
        try:
            db.execute("ALTER TABLE users ADD COLUMN cashback INTEGER NOT NULL DEFAULT 0")
        except sqlite3.OperationalError:
            pass
        db.execute("""CREATE TABLE IF NOT EXISTS cashback_ledger (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL REFERENCES users(id),
            booking_id INTEGER REFERENCES bookings(id),
            amount INTEGER NOT NULL,
            kind TEXT NOT NULL,
            note TEXT NOT NULL,
            created TEXT DEFAULT CURRENT_TIMESTAMP
        )""")
        db.execute("""UPDATE users SET cashback=MAX(0, (
            SELECT COALESCE(SUM(amount),0) FROM cashback_ledger WHERE user_id=users.id
        )) WHERE id IN (SELECT user_id FROM cashback_ledger)""")
        db.commit()
    finally:
        db.close()

    def sync_bonus(uid):
        # Keep the full signed history even when a reward has already been spent.
        g.db.execute("""UPDATE users SET cashback=MAX(0, (
            SELECT COALESCE(SUM(amount),0) FROM cashback_ledger WHERE user_id=?
        )) WHERE id=?""", (uid, uid))

    @app.get('/api/email-status')
    def email_status():
        return {"available": all(os.getenv(k) for k in
                ('QC_SMTP_HOST', 'QC_SMTP_USER', 'QC_SMTP_PASSWORD'))}

    @app.get('/')
    def index():
        return app.send_static_file('index.html')

    @app.errorhandler(Problem)
    def nice_error(e):
        return jsonify(error=e.message), e.status

    @app.errorhandler(HTTPException)
    def http_error(e):
        return jsonify(error="Not found" if e.code == 404 else "Invalid input"), e.code

    @app.errorhandler(sqlite3.IntegrityError)
    def conflict(e):
        return jsonify(error="Duplicate or linked item"), 409

    @app.before_request
    def begin():
        if not request.path.startswith('/api/'):
            return
        g.db = connect(app.config['DATABASE'])
        if request.method != 'GET':
            require(
                request.headers.get('X-Cinema') == '1' and
                request.headers.get('Origin', request.host_url[:-1]) == request.host_url[:-1],
                "Access denied", 403
            )
            g.db.execute("BEGIN IMMEDIATE")
        user = g.db.execute(
            "SELECT id,name,email,role,cashback FROM users WHERE id=? AND epoch=?",
            (session.get('uid'), session.get('epoch'))
        ).fetchone()
        g.user = dict(user) if user else None
        g.admin = bool(user and user['role'] == 'admin')
        if request.path.startswith('/api/admin/'):
            require(g.admin, 'Access denied', 403)

    @app.after_request
    def finish(resp):
        if 'db' in g:
            resp.headers['Cache-Control'] = 'no-store'
            if resp.status_code < 400:
                g.db.commit()
            else:
                g.db.rollback()
        resp.headers['X-Content-Type-Options'] = 'nosniff'
        resp.headers['Content-Security-Policy'] = (
            "default-src 'self'; style-src 'self' 'unsafe-inline'; "
            "frame-src https://www.youtube-nocookie.com; frame-ancestors 'none'; base-uri 'none'"
        )
        return resp

    @app.teardown_request
    def close(error):
        if 'db' in g:
            g.db.close()

    @app.get('/api/me')
    def me():
        return jsonify(g.user)

    @app.get('/api/cashback')
    @private
    def cashback_history():
        return jsonify(rows(
            "SELECT id, booking_id, amount, kind, note, created FROM cashback_ledger WHERE user_id=? ORDER BY id DESC",
            (g.user['id'],)
        ))

    @app.post('/api/register')
    @app.post('/api/login')
    def login():
        d = body()
        email = field(d, 'email', 160).casefold()
        require(re.fullmatch(r'[^\s@]+@[^\s@]+\.[^\s@]+', email), "Invalid email")
        pwd = password(d)
        if request.path.endswith('/register'):
            require(
                not g.db.execute("SELECT id FROM users WHERE email=?", (email,)).fetchone(),
                "Email already registered", 409
            )
            g.db.execute(
                "INSERT INTO users(name,email,password_hash) VALUES(?,?,?)",
                (field(d, 'name', 50), email, generate_password_hash(pwd))
            )
        u = g.db.execute("SELECT * FROM users WHERE email=?", (email,)).fetchone()
        require(u and check_password_hash(u['password_hash'], pwd), "Incorrect email or password", 401)
        session.clear()
        session.update(uid=u['id'], epoch=u['epoch'])
        return {k: u[k] for k in ('id', 'name', 'email', 'role', 'cashback')}

    @app.post('/api/logout')
    def logout():
        session.clear()
        return {"ok": True}

    @app.put('/api/me')
    @private
    def profile():
        d = body()
        uid = g.user['id']
        name = field(d, 'name', 50)
        if d.get('password'):
            current = one("SELECT password_hash FROM users WHERE id=?", (uid,))
            old = d.get('old')
            require(
                type(old) is str and len(old) <= 128 and check_password_hash(current['password_hash'], old),
                "Incorrect email or password", 403
            )
            g.db.execute(
                "UPDATE users SET password_hash=?,epoch=epoch+1 WHERE id=?",
                (generate_password_hash(password(d)), uid)
            )
            session['epoch'] += 1
        g.db.execute("UPDATE users SET name=? WHERE id=?", (name, uid))
        return {**g.user, 'name': name}

    @app.get('/api/catalog')
    @app.get('/api/admin/catalog')
    def catalog():
        stamp = now()
        cutoff = '' if request.path.startswith('/api/admin/') else stamp
        return dict(
            movies=rows('SELECT * FROM movies ORDER BY id'),
            cinemas=rows('SELECT * FROM cinemas ORDER BY id'),
            screenings=rows(
                """SELECT s.*,110-(SELECT count(*) FROM booking_seats bs
                     WHERE bs.screening_id=s.id AND released=0) AS free
                     FROM screenings s WHERE starts>? ORDER BY starts,id""",
                (cutoff,)
            ),
            now=stamp
        )

    @app.get('/api/screenings/<int:sid>/seats')
    def availability(sid):
        show = one("SELECT * FROM screenings WHERE id=?", (sid,))
        require(show['starts'] > now(), "Screening has started", 409)
        taken = {
            r[0] for r in g.db.execute(
                "SELECT seat FROM booking_seats WHERE screening_id=? AND released=0", (sid,)
            )
        }
        return jsonify([
            dict(id=s, row=s[0], row_no=ord(s[0]) - 64, seat=int(s[1:]), taken=s in taken)
            for s in SEATS
        ])

    @app.post('/api/bookings')
    def book():
        d = body()
        sid = number(d, 'screening_id')
        seats = d.get('seats')

        require(
            type(seats) is list
            and 1 <= len(seats) <= 8
            and all(s in SEATS for s in seats)
            and len(seats) == len(set(seats)),
            "Choose 1 to 8 different seats"
        )

        show = one("SELECT * FROM screenings WHERE id=?", (sid,))
        require(show['starts'] > now(), "Screening has started", 409)
        require(
            all(d.get(k) == show[k] for k in
                ('starts', 'price', 'movie_id', 'cinema_id', 'hall', 'audio')),
            "Screening changed. Reload the page", 409
        )

        payment_method = d.get('payment_method')
        require(payment_method in ('card', 'apple', 'kaspi'), "Choose a payment method")

        guest_email = None
        if g.user:
            user_id = g.user['id']
        else:
            guest_email = field(d, 'guest_email', 160).casefold()
            require(re.fullmatch(r'[^\s@]+@[^\s@]+\.[^\s@]+', guest_email), "Invalid email")
            user_id = None

        base_price = show['price']
        ticket_prices = {
            'adult': base_price,
            'student': round(base_price * 0.8),
            'child': round(base_price * 0.6),
            'standard': base_price * 4
        }

        ticket_types = d.get('ticket_types')
        require(
            type(ticket_types) is dict
            and set(ticket_types) == set(seats)
            and all(isinstance(v, str) and v in ticket_prices for v in ticket_types.values()),
            "Choose a ticket type for every seat"
        )
        require(
            all((ticket_types[s] == 'standard') == (s[0] in ('G', 'H')) for s in seats),
            "Invalid ticket type for this seat"
        )

        subtotal = sum(ticket_prices[ticket_types[s]] for s in seats)
        cashback_used = 0
        if g.user and d.get('use_cashback'):
            balance = g.user['cashback']
            cashback_used = min(balance, subtotal)

        total = max(0, subtotal - cashback_used)
        cashback_earned = round(total * 0.10) if g.user else 0
        code = 'KESH-' + secrets.token_hex(4).upper()

        bid = g.db.execute(
            """INSERT INTO bookings(code,user_id,screening_id,total,payment_method,cashback_used,cashback_earned,guest_email)
               VALUES(?,?,?,?,?,?,?,?)""",
            (code, user_id, sid, total, payment_method, cashback_used, cashback_earned, guest_email)
        ).lastrowid

        try:
            g.db.executemany(
                "INSERT INTO booking_seats(booking_id,screening_id,seat) VALUES(?,?,?)",
                [(bid, sid, s) for s in seats]
            )
        except sqlite3.IntegrityError:
            raise Problem("A seat was just taken. Choose again", 409)

        if g.user:
            if cashback_used > 0:
                g.db.execute(
                    "INSERT INTO cashback_ledger(user_id,booking_id,amount,kind,note) VALUES(?,?,?,?,?)",
                    (user_id, bid, -cashback_used, 'spend', f'Used on {code}')
                )
            if cashback_earned > 0:
                g.db.execute(
                    "INSERT INTO cashback_ledger(user_id,booking_id,amount,kind,note) VALUES(?,?,?,?,?)",
                    (user_id, bid, cashback_earned, 'earn', f'10% cashback from {code}')
                )

        if user_id is not None:
            sync_bonus(user_id)
        return {
            "id": bid,
            "code": code,
            "total": total,
            "cashback_used": cashback_used,
            "cashback_earned": cashback_earned
        }, 201

    @app.post('/api/guest/booking')
    def guest_lookup():
        d = body()
        code = field(d, 'code', 32).upper()
        email = field(d, 'email', 160).casefold()
        require(re.fullmatch(r'[^\s@]+@[^\s@]+\.[^\s@]+', email), "Invalid email")
        return jsonify(one(
            """SELECT b.id,b.code,b.total,b.cancelled,b.created,
              b.payment_method,b.cashback_used,b.cashback_earned,b.guest_email,
              m.en,m.kk,m.ru,m.art,c.name,c.address,s.starts,s.audio,s.hall,s.starts>? AS upcoming,
              group_concat(bs.seat,', ') AS seats FROM bookings b
              JOIN booking_seats bs ON b.id=bs.booking_id JOIN screenings s ON s.id=b.screening_id
              JOIN cinemas c ON c.id=s.cinema_id JOIN movies m ON m.id=s.movie_id
              WHERE UPPER(b.code)=? AND LOWER(b.guest_email)=? GROUP BY b.id""",
            (now(), code, email)
        ))

    @app.post('/api/guest/booking/cancel')
    def guest_cancel():
        d = body()
        code = field(d, 'code', 32).upper()
        email = field(d, 'email', 160).casefold()
        b = one(
            """SELECT b.*,s.starts FROM bookings b JOIN screenings s ON b.screening_id=s.id
               WHERE UPPER(b.code)=? AND LOWER(b.guest_email)=?""",
            (code, email)
        )
        require(b['starts'] > now(), "Screening has started", 409)
        g.db.execute("UPDATE bookings SET cancelled=1 WHERE id=?", (b['id'],))
        return {"ok": True}

    @app.post('/api/bookings/<int:bid>/email')
    @private
    def send_ticket_email(bid):
        d = body()
        email = field(d, 'email', 160)
        require(re.fullmatch(r'[^\s@]+@[^\s@]+\.[^\s@]+', email), "Invalid email")

        booking = one("""
            SELECT b.code, b.total, b.payment_method, b.cashback_used, b.cashback_earned,
                   m.en AS movie, s.starts, s.hall, c.name AS cinema,
                   (SELECT group_concat(bs.seat, ', ') FROM booking_seats bs WHERE bs.booking_id = b.id) AS seats
            FROM bookings b
            JOIN screenings s ON s.id = b.screening_id
            JOIN movies m ON m.id = s.movie_id
            JOIN cinemas c ON c.id = s.cinema_id
            WHERE b.id = ? AND b.user_id = ? AND b.cancelled = 0
        """, (bid, g.user['id']))

        host = os.getenv('QC_SMTP_HOST')
        sender = os.getenv('QC_SMTP_USER')
        smtp_password = os.getenv('QC_SMTP_PASSWORD')
        if not host or not sender or not smtp_password:
            return {"sent": False}

        msg = EmailMessage()
        msg['Subject'] = 'Kesh - Your ticket'
        msg['From'] = sender
        msg['To'] = email
        msg.set_content(f"""
KESH CINEMA

Booking confirmed!

Booking code: {booking['code']}
Movie: {booking['movie']}
Cinema: {booking['cinema']}
Date: {booking['starts']}
Hall: {booking['hall']}
Seats: {booking['seats']}
Payment: {booking['payment_method']}
Cashback used: {booking['cashback_used']} KZT
Cashback earned: {booking['cashback_earned']} KZT
Total paid: {booking['total']} KZT

Demo booking - No real payment.

Thank you for choosing Kesh!
        """)

        try:
            with smtplib.SMTP_SSL(host, 465, timeout=10, context=ssl.create_default_context()) as smtp:
                smtp.login(sender, smtp_password)
                smtp.send_message(msg)
            return {"sent": True}
        except (OSError, smtplib.SMTPException):
            return {"sent": False}

    @app.get('/api/admin/bookings')
    @app.get('/api/bookings')
    @private
    def bookings():
        all_users = request.path.startswith('/api/admin/')
        return jsonify(rows(
            """SELECT b.id,b.code,b.total,b.cancelled,b.created,
              b.payment_method,b.cashback_used,b.cashback_earned,b.guest_email,
              COALESCE(u.email, b.guest_email) AS email,
              m.en,m.kk,m.ru,m.art,c.name,c.address,s.starts,s.audio,s.hall,s.starts>? AS upcoming,
              group_concat(bs.seat,', ') AS seats FROM bookings b
              JOIN booking_seats bs ON b.id=bs.booking_id JOIN screenings s ON s.id=b.screening_id
              JOIN cinemas c ON c.id=s.cinema_id JOIN movies m ON m.id=s.movie_id
              LEFT JOIN users u ON u.id=b.user_id WHERE ? OR b.user_id=? GROUP BY b.id ORDER BY b.id DESC""",
            (now(), all_users, g.user['id'])
        ))

    @app.post('/api/bookings/<int:bid>/cancel')
    @private
    def cancel(bid):
        b = one(
            """SELECT b.*,s.starts FROM bookings b JOIN screenings s ON b.screening_id=s.id
               WHERE b.id=?""",
            (bid,)
        )
        require(g.admin or b['user_id'] == g.user['id'], "Access denied", 403)
        require(b['starts'] > now(), "Screening has started", 409)
        if not b['cancelled']:
            g.db.execute("UPDATE bookings SET cancelled=1 WHERE id=?", (bid,))
            if b['user_id']:
                uid = b['user_id']
                if b['cashback_earned'] > 0:
                    g.db.execute(
                        "INSERT INTO cashback_ledger(user_id,booking_id,amount,kind,note) VALUES(?,?,?,?,?)",
                        (uid, bid, -b['cashback_earned'], 'reverse', f'Reversed from cancelled {b["code"]}')
                    )
                if b['cashback_used'] > 0:
                    g.db.execute(
                        "INSERT INTO cashback_ledger(user_id,booking_id,amount,kind,note) VALUES(?,?,?,?,?)",
                        (uid, bid, b['cashback_used'], 'refund', f'Refunded from cancelled {b["code"]}')
                    )
                sync_bonus(uid)
        return {"ok": True}

    @app.get('/api/admin/users')
    def users():
        return jsonify(rows('SELECT id,name,email,role,cashback FROM users ORDER BY id'))

    @app.put('/api/admin/users/<int:uid>')
    def set_role(uid):
        user = one("SELECT email FROM users WHERE id=?", (uid,))
        require(uid != g.user['id'] and user['email'] != ADMIN, "Access denied", 403)
        role = body().get('role')
        require(role in ('customer', 'admin'))
        g.db.execute("UPDATE users SET role=?,epoch=epoch+1 WHERE id=?", (role, uid))
        return {"ok": True}

    @app.route('/api/admin/<kind>', methods=['POST'])
    @app.route('/api/admin/<kind>/<int:pk>', methods=['PUT', 'DELETE'])
    def crud(kind, pk=None):
        require(kind in FIELDS, "Not found", 404)
        if pk is not None:
            one(f"SELECT id FROM {kind} WHERE id=?", (pk,))
        if request.method == 'DELETE':
            g.db.execute(f"DELETE FROM {kind} WHERE id=?", (pk,))
            return {"ok": True}
        fields = FIELDS[kind]
        values = validate(kind, body(), pk)
        if pk is None:
            params = ','.join('?' for _ in fields)
            pk = g.db.execute(
                f"INSERT INTO {kind} ({','.join(fields)}) VALUES ({params})", values
            ).lastrowid
        else:
            assignments = ','.join(f'{key}=?' for key in fields)
            g.db.execute(f"UPDATE {kind} SET {assignments} WHERE id=?", (*values, pk))
        return {"id": pk}

    return app