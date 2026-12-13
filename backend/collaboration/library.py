"""Curated project templates reference live forms. Recheck membership on every use."""
import secrets
from backend.collaboration import teams,revisions
from backend.surveys import studio
from backend.surveys.models import check,valid_text


def init(db):
    db.executescript("""
    CREATE TABLE IF NOT EXISTS team_templates(
        project INTEGER, kind TEXT, category TEXT NOT NULL, PRIMARY KEY(project,kind));
    CREATE TABLE IF NOT EXISTS team_stars(
        project INTEGER, kind TEXT, username TEXT, PRIMARY KEY(project,kind,username));
    CREATE TRIGGER IF NOT EXISTS forget_template AFTER DELETE ON team_forms BEGIN
      DELETE FROM team_templates WHERE project=old.project AND kind=old.kind;
    END;
    CREATE TRIGGER IF NOT EXISTS forget_stars AFTER DELETE ON team_templates BEGIN
      DELETE FROM team_stars WHERE project=old.project AND kind=old.kind;
    END;
    CREATE TRIGGER IF NOT EXISTS move_stars AFTER UPDATE OF name ON users BEGIN
      UPDATE team_stars SET username=new.name WHERE username=old.name;
    END;
    CREATE TRIGGER IF NOT EXISTS remove_stars AFTER DELETE ON team_members BEGIN
      DELETE FROM team_stars WHERE project=old.project AND username=old.user;
    END;
    """)


def handle(h,db,path,body,user,admin,post):
    if path!='/api/library':
        return False
    check(post and user and not admin and teams.enabled(db,user),teams.DENIED,403)
    action=body.get('action')
    check(action in ('publish','remove','star','copy'))
    h.rate('library',40)
    db.execute('BEGIN IMMEDIATE')
    pid=teams.check_id(body.get('project'))
    kind=body.get('kind')
    check(type(kind)==str and kind.startswith('q'))
    project=teams.membership(db,user,pid)
    check(project and teams.attached(db,project,kind),teams.DENIED,403)
    owner=project['owner']==user
    entry=(pid,kind)
    exists=db.execute('SELECT 1 FROM team_templates WHERE project=? AND kind=?',entry).fetchone()
    if action!='publish':
        check(exists,'模板已移除',404)
    if action!='remove':
        rights=teams.effective(db,project,kind)
        check(not rights['paused'] and not rights['noCopy'],teams.FORBIDDEN,403)
    result={}
    if action in ('publish','remove'):
        check(owner,teams.FORBIDDEN,403)
        if action=='publish':
            category=body.get('category')
            check(valid_text(category,24))
            db.execute("""INSERT INTO team_templates VALUES(?,?,?) ON CONFLICT(project,kind)
                          DO UPDATE SET category=excluded.category""",(*entry,category.strip()))
        else:
            db.execute('DELETE FROM team_templates WHERE project=? AND kind=?',entry)
        teams.log(db,pid,user,'更新团队模板' if action=='publish' else '移除团队模板',kind)
    elif action=='star':
        check(type(body.get('value'))==bool)
        db.execute('INSERT OR IGNORE INTO team_stars VALUES(?,?,?)' if body['value'] else
                   'DELETE FROM team_stars WHERE project=? AND kind=? AND username=?',(*entry,user))
    else:
        doc=revisions.as_draft(teams.definition(db,kind))
        key='d-'+secrets.token_hex(8)
        studio.save_draft(db,user,key,dict(content=doc,rev=''))
        teams.log(db,pid,user,'从团队模板创建草稿',kind)
        result['key']=key
    db.commit()
    h.reply(result)
    return True
