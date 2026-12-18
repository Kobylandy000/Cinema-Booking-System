import unittest
import tempfile
from datetime import datetime, timedelta
from concurrent.futures import ThreadPoolExecutor
from contextlib import redirect_stdout, closing
from io import StringIO
from .app import create_app, connect


class CinemaTest(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.folder = tmp.name
        with redirect_stdout(StringIO()):
            self.app = create_app(self.folder)
        self.app.testing = True
        self.user, self.admin, self.other = [self.app.test_client() for _ in range(3)]
        for i, c in enumerate((self.user, self.admin, self.other)):
            c.environ_base['HTTP_X_CINEMA'] = '1'
            self.assertEqual(c.post('/api/register', json=self.identity(i)).status_code, 200)
        # Seed already creates id=1 (root admin), so registered test users are id=2, 3, 4.
        with closing(connect(self.app.config['DATABASE'])) as db:
            db.execute("UPDATE users SET role='admin' WHERE id=3")
            db.commit()
        self.catalog = self.user.get('/api/catalog').json
        self.s = self.catalog['screenings'][0]
        self.base = '/api/screenings/' + str(self.s['id']) + '/seats'

    def identity(self, i):
        return dict(
            name='Demo',
            email=f'user{i}@example.org',
            password='Test123!pass',
            role='admin',
        )

    def book(self, c, seats, **kwargs):
        data = {
            **self.s,
            'screening_id': self.s['id'],
            'seats': seats,
            'payment_method': 'kaspi',
            'ticket_types': {v: 'adult' for v in seats if isinstance(v, str)},
            **kwargs,
        }
        return c.post('/api/bookings', json=data)

    def test_auth_and_profile(self):
        c = self.user
        self.assertEqual(c.get('/api/me').json['role'], 'customer')
        self.assertEqual(c.post('/api/register', json=self.identity(0)).status_code, 409)
        self.assertEqual(
            c.post('/api/register', json={**self.identity(99), 'password': 'weak'}).status_code,
            400,
        )
        self.assertEqual(
            c.put('/api/me', json=dict(name='New', password='New123!pass', old='oops')).status_code,
            403,
        )
        self.assertEqual(
            c.put('/api/me', json=dict(name='New', password='New123!pass', old='Test123!pass')).status_code,
            200,
        )
        c.post('/api/logout')
        # Unauthenticated booking without guest_email is rejected (400 with guest validation, 401 if auth-first).
        self.assertIn(self.book(c, ['A1']).status_code, (400, 401))
        guest_res = self.book(c, ['A1'], guest_email='guest@example.org')
        self.assertEqual(guest_res.status_code, 201)
        self.assertEqual(c.post('/api/login', json=self.identity(0)).status_code, 401)
        self.assertEqual(
            c.post('/api/login', json={**self.identity(0), 'password': 'New123!pass'}).json['name'],
            'New',
        )

    def test_bonus_refunds(self):
        c = self.user
        for order in [(0, 1), (1, 0)]:
            a = self.book(c, ['A1']).json
            b = self.book(c, ['A2'], use_cashback=True).json
            self.assertEqual(b['cashback_used'], a['cashback_earned'])
            for i in order:
                url = f"/api/bookings/{(a,b)[i]['id']}/cancel"
                for _ in range(2):
                    self.assertEqual(c.post(url).status_code, 200)
                net = sum(x['amount'] for x in c.get('/api/cashback').json)
                self.assertEqual(c.get('/api/me').json['cashback'], max(0, net))
            self.assertEqual(net, 0)

    def test_guest_flow(self):
        c = self.user
        c.post('/api/logout')
        email = 'guest@example.org'
        b = self.book(c, ['A1'], guest_email=email)
        self.assertEqual(b.status_code, 201)
        d = dict(code=b.json['code'], email=email)
        path = '/api/guest/booking'
        self.assertEqual(c.post(path, json=d).status_code, 200)
        self.assertEqual(c.post(path+'/cancel', json=d).status_code, 200)
        self.assertEqual(self.book(c, ['A1'], guest_email=email).status_code, 201)

    def test_email_delivery(self):
        from unittest.mock import patch
        c = self.user
        url = f"/api/bookings/{self.book(c, ['A1']).json['id']}/email"
        d = dict(email='test@example.org')
        with patch.dict('os.environ', QC_SMTP_HOST=''):
            self.assertFalse(c.get('/api/email-status').json['available'])
            self.assertFalse(c.post(url, json=d).json['sent'])
        with patch.dict('os.environ', QC_SMTP_HOST='example.org', QC_SMTP_USER='demo@example.org',
                        QC_SMTP_PASSWORD='mock'), patch('backend.app.smtplib.SMTP_SSL') as smtp:
            self.assertTrue(c.get('/api/email-status').json['available'])
            self.assertTrue(c.post(url, json=d).json['sent'])
            client = smtp.return_value.__enter__.return_value
            self.assertEqual(client.send_message.call_args.args[0]['To'], d['email'])
            client.send_message.side_effect = OSError()
            self.assertFalse(c.post(url, json=d).json['sent'])

    def test_cancel_and_ownership(self):
        book = self.book(self.user, ['A1', 'A2'], total=1)
        self.assertEqual(book.status_code, 201)
        self.assertEqual(self.user.get('/api/bookings').json[0]['total'], 4000)
        self.assertEqual(self.other.get('/api/bookings').json, [])
        self.assertEqual(self.book(self.other, ['B4', 'A2']).status_code, 409)
        self.assertFalse(self.user.get(self.base).json[18]['taken'])
        self.assertEqual(len(self.admin.get('/api/admin/bookings').json), 1)
        path = '/api/bookings/' + str(book.json['id']) + '/cancel'
        self.assertEqual(self.other.post(path).status_code, 403)
        self.assertEqual(self.user.post(path).status_code, 200)
        self.assertEqual(self.book(self.other, ['A1']).status_code, 201)
        self.assertTrue(self.user.get('/api/bookings').json[0]['cancelled'])

    def test_race(self):
        with ThreadPoolExecutor(2) as pool:
            codes = list(pool.map(lambda c: self.book(c, ['F10']).status_code, [self.user, self.other]))
        self.assertEqual(sorted(codes), [201, 409])

    def test_restart(self):
        self.book(self.user, ['A1'])
        new = create_app(self.folder).test_client()
        self.assertTrue(new.get(self.base).json[0]['taken'])
        self.assertEqual(new.post('/api/login', json=self.identity(0), headers={'X-Cinema': '1'}).status_code, 200)
        self.assertEqual(new.get('/api/bookings').json[0]['seats'], 'A1')

    def test_inputs(self):
        for seats in [[], ['A1', 'A1'], ['X1'], ['A0'], ['A1'] * 9, [{}]]:
            self.assertEqual(self.book(self.user, seats).status_code, 400)
        self.assertEqual(self.book(self.user, ['A1'], price=1).status_code, 409)
        self.assertEqual(self.user.post('/api/logout', headers={'Origin': 'https://example.org'}).status_code, 403)
        self.assertEqual(self.app.test_client().post('/api/register', json=self.identity(4)).status_code, 403)

    def test_permissions(self):
        self.assertEqual(self.user.get('/api/admin/users').status_code, 403)
        self.assertEqual(self.user.post('/api/admin/movies', json={}).status_code, 403)
        self.assertEqual(self.admin.put('/api/admin/users/3', json={'role': 'customer'}).status_code, 403)
        self.assertEqual(self.admin.put('/api/admin/users/2', json={'role': 'admin'}).status_code, 200)
        self.assertIsNone(self.user.get('/api/me').json)
        self.user.post('/api/login', json=self.identity(0))
        self.assertEqual(self.user.get('/api/admin/users').status_code, 200)

    def test_crud(self):
        c = self.admin

        def add(kind, d):
            reply = c.post('/api/admin/' + kind, json=d)
            self.assertEqual(reply.status_code, 200)
            return reply.json['id']

        m = {**self.catalog['movies'][0], 'en': 'Test'}
        cinema = {'name': 'Kino', 'address': 'Abai 78'}
        mid = add('movies', m)
        cid = add('cinemas', cinema)
        show = dict(
            self.s,
            movie_id=mid,
            cinema_id=cid,
            starts=(datetime.now() + timedelta(days=1)).isoformat(timespec='minutes'),
        )
        sid = add('screenings', show)
        self.assertEqual(c.post('/api/admin/screenings', json=show).status_code, 409)
        self.assertEqual(c.delete('/api/admin/movies/' + str(mid)).status_code, 409)
        for k, pk, d, key, value in [
            ('screenings', sid, show, 'price', 3900),
            ('cinemas', cid, cinema, 'name', 'Park'),
            ('movies', mid, m, 'en', 'Alpha'),
        ]:
            url = f'/api/admin/{k}/{pk}'
            self.assertEqual(c.put(url, json={**d, key: value}).status_code, 200)
            items = c.get('/api/admin/catalog').json[k]
            self.assertEqual(next(r for r in items if r['id'] == pk)[key], value)
            self.assertEqual(c.delete(url).status_code, 200)
            self.assertFalse(any(r['id'] == pk for r in c.get('/api/admin/catalog').json[k]))