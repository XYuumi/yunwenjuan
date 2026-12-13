"""Exercise the question library against a disposable SQLite database."""
import sqlite3
import sys
import unittest
from pathlib import Path

sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from backend.surveys import bank
from backend.surveys.models import Problem


class QuestionBank(unittest.TestCase):
    def setUp(self):
        self.db=sqlite3.connect(':memory:')
        self.addCleanup(self.db.close)
        self.db.executescript("""
            CREATE TABLE users(name TEXT PRIMARY KEY);
            INSERT INTO users VALUES ('first'),('second');
        """)
        bank.init(self.db)
        self.question=dict(kind='rank',title='Priorities',required=False,options=['Saturday','Sunday'],
                           when={'id':'2','value':'yes'},pageBreak=True,source=13)

    def reply(self,result):
        self.result=result

    def call(self,action,user='first',admin=False,post=True,**kw):
        body=dict(action=action,**kw)
        with self.db:
            self.assertTrue(bank.handle(self,self.db,'/api/question-bank',body,user,admin,post))
        return self.result

    def test_scope(self):
        for args in ({'user':''},{'admin':True},{'post':False},{'user':'missing'}):
            with self.assertRaises(Problem):
                self.call('list',**args)
        ref=self.call('add',question=self.question)['id']
        self.assertEqual(self.call('list',user='second'),dict(items=[]))
        for action in ('load','delete'):
            with self.assertRaises(Problem):
                self.call(action,user='second',id=ref)
        with self.db:
            self.db.execute("UPDATE users SET name='renamed' WHERE name='first'")
        self.assertEqual(self.call('load',user='renamed',id=ref)['question'],
                         dict(kind='rank',title='Priorities',required=False,options=['Saturday','Sunday']))
        with self.db:
            self.db.execute("DELETE FROM users WHERE name='renamed'")
            self.db.execute("INSERT INTO users VALUES ('renamed')")
        self.assertFalse(self.call('list',user='renamed')['items'])

    def test_validation(self):
        self.call('add',question=self.question)
        for q in [self.question,dict(self.question,options=['x']*3),dict(self.question,kind='picture',images=['javascript:bad','']),
                  dict(self.question,kind='unknown'),dict(self.question,kind={})]:
            with self.assertRaises(Problem):
                self.call('add',question=q)
        for n in range(99):
            self.call('add',question=dict(kind='slider',title='Slider '+str(n)))
        with self.assertRaises(Problem):
            self.call('add',question=dict(kind='signature',title='Signature'))
        items=self.call('list')['items']
        self.assertEqual(len(items),100)
        self.call('delete',id=items[0]['id'])
        self.assertEqual(len(self.call('list')['items']),99)


if __name__=='__main__':
    unittest.main()
