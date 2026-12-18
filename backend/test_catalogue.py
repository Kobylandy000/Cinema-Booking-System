import sqlite3, struct, tempfile, unittest
from datetime import date,timedelta
from pathlib import Path
from unittest.mock import patch
from flask import Flask
from . import seed, media


class CatalogueTest(unittest.TestCase):
    def test_programme(self):
        with sqlite3.connect(':memory:') as db, patch.object(seed,'reset_admin'):
            seed.initialize(db)
            seed.initialize(db)
            days=[]
            for n in range(1,14):
                day=(date.today()+timedelta(days=n)).isoformat()
                ids={r[0] for r in db.execute("SELECT movie_id FROM screenings WHERE date(starts)=?",(day,))}
                self.assertEqual(len(ids),20)
                if days:
                    self.assertEqual(len(days[-1]&ids),10)
                days.append(ids)
            self.assertEqual(len(set.union(*days)),42)

    def test_upgrade(self):
        with sqlite3.connect(':memory:') as db:
            schema=Path(seed.__file__).with_name('schema.sql').read_text()
            db.executescript(schema.replace('AND 47','AND 31'))
            db.execute('PRAGMA user_version=1')
            db.executemany("INSERT INTO movies VALUES(NULL,?,?,?,?,?,?,?,?,?,?)",seed.FILMS[:26])
            day=(date.today()+timedelta(days=1)).isoformat()
            db.execute("INSERT INTO users(name,email,password_hash) VALUES('User','user@example.org','test')")
            db.execute("INSERT INTO cinemas VALUES(1,'Cinema','Test')")
            for mid in range(1,27):
                db.execute("INSERT INTO screenings VALUES(?,?,1,?,?,2000,'kk')",(mid,mid,mid,f'{day}T{11+(mid+1)%4}:30'))
            db.execute("INSERT INTO bookings(code,user_id,screening_id,total) VALUES('keep',1,1,2000)")
            db.execute("INSERT INTO booking_seats VALUES(1,1,'A1',0)")
            db.commit()
            seed.initialize(db)
            seed.initialize(db)
            self.assertEqual(db.execute('SELECT count(*) FROM movies').fetchone()[0],42)
            self.assertEqual(db.execute('SELECT seat FROM booking_seats').fetchone()[0],'A1')
            self.assertFalse(db.execute('PRAGMA foreign_key_check').fetchall())
            self.assertIn(db.execute('SELECT count(distinct movie_id) FROM screenings WHERE date(starts)=?',(day,)).fetchone()[0],(20,21))

    def test_poster_retry(self):
        def png(w,h):
            return bytes.fromhex('89504e470d0a1a0a0000000d49484452')+struct.pack('>II',w,h)+bytes(3000)
        with tempfile.TemporaryDirectory() as folder, patch.object(media,'POSTERS',Path(folder)):
            app=Flask(__name__)
            media.install(app,Path(folder))
            for i in [11,12]:
                with patch.object(media,'download',side_effect=[png(720,480),png(500,750)]) as fetch:
                    for _ in range(2):
                        with app.test_client().get(f'/artwork/{i}/poster') as response:
                            self.assertEqual(response.data,png(500,750))
                    self.assertEqual(fetch.call_count,2)
