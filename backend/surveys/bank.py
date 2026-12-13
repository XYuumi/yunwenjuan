"""Private, reusable questions. References to other questions stay with the survey."""
import json
import secrets

from backend.surveys.models import check, custom_schema


def init(db):
    db.executescript("""
        CREATE TABLE IF NOT EXISTS bank_questions(
            owner TEXT NOT NULL, id TEXT NOT NULL, title TEXT NOT NULL,
            kind TEXT NOT NULL, content TEXT NOT NULL, PRIMARY KEY(owner,id)
        );
        CREATE TRIGGER IF NOT EXISTS bank_user_rename AFTER UPDATE OF name ON users
        BEGIN
            UPDATE bank_questions SET owner=new.name WHERE owner=old.name;
        END;
        CREATE TRIGGER IF NOT EXISTS bank_user_delete AFTER DELETE ON users
        BEGIN
            DELETE FROM bank_questions WHERE owner=old.name;
        END;
    """)


def handle(h,db,path,body,user,admin,post):
    if path!='/api/question-bank':
        return False
    check(user,'请先登录',401)
    check(post and not admin,'仅限普通用户操作',403)
    check(body.get('user',user)==user,'账号已变更，请重新登录',403)
    action=body.get('action')
    check(action in ('list','load','add','delete'))
    if action in ('add','delete'):
        db.execute('BEGIN IMMEDIATE')
    check(db.execute('SELECT 1 FROM users WHERE name=?',(user,)).fetchone(),'账号有变更，请重新登录',401)
    result={}
    if action=='list':
        # Only fetch image data when the owner actually inserts the question.
        result['items']=[dict(id=k,title=t,kind=m) for k,t,m in db.execute(
            'SELECT id,title,kind FROM bank_questions WHERE owner=? ORDER BY rowid DESC',(user,))]
    elif action=='add':
        q=body.get('question')
        check(isinstance(q,dict) and isinstance(q.get('kind'),str))
        item={k:q[k] for k in ('title','kind','required','options','images','factors','minimum','maximum') if k in q}
        question=custom_schema({'title':'题库','questions':[item]})['steps'][0]['questions'][0]
        question.pop('id',None)
        question.pop('pageBreak',None)
        data=json.dumps(question,ensure_ascii=False,separators=(',',':'))
        count,size=db.execute('SELECT count(*),coalesce(sum(length(cast(content AS BLOB))),0) FROM bank_questions WHERE owner=?',(user,)).fetchone()
        check(not db.execute('SELECT 1 FROM bank_questions WHERE owner=? AND content=?',(user,data)).fetchone(),'这道题已在常用题库中')
        check(count<100 and size+len(data.encode())<=20*1024*1024,'题库已满，请先整理常用题')
        result['id']=secrets.token_hex(12)
        db.execute('INSERT INTO bank_questions(owner,id,title,kind,content) VALUES(?,?,?,?,?)',
                   (user,result['id'],question['title'],question['kind'],data))
    else:
        key=body.get('id')
        check(isinstance(key,str) and len(key)==24)
        row=db.execute('SELECT content FROM bank_questions WHERE owner=? AND id=?',(user,key)).fetchone()
        check(row,'常用题不存在或已删除',404)
        if action=='load':
            result['question']=json.loads(row[0])
        else:
            db.execute('DELETE FROM bank_questions WHERE owner=? AND id=?',(user,key))
    db.commit()
    h.reply(result)
    return True
