"""Account appearance preferences and editorial release notes."""
import json
import re
from datetime import datetime
from backend.surveys.models import check
from backend.platform.operations import log, date

VERSION = '1.19.0'
PRODUCT_DATES = {
    "1.0.0": "2025-06-24",
    "1.2.0": "2025-07-19",
    "1.3.0": "2025-09-11",
    "1.3.1": "2025-10-06",
    "1.3.2": "2025-10-31",
    "1.3.3": "2025-11-26",
    "1.3.4": "2025-12-21",
    "1.4.0": "2026-01-15",
    "1.4.1": "2026-02-09",
    "1.4.2": "2026-03-06",
    "1.4.3": "2026-04-01",
    "1.4.4": "2026-04-27",
    "1.5.0": "2026-05-17",
    "1.5.1": "2026-06-05",
    "1.5.2": "2026-06-25",
    "1.5.3": "2026-07-15",
    "1.5.4": "2026-08-03",
    "1.5.5": "2026-08-23",
    "1.6.0": "2026-09-11",
    "1.6.1": "2026-09-30",
    "1.7.0": "2026-10-18",
    "1.9.0": "2026-11-05",
    "1.10.0": "2026-11-25",
    "1.10.1": "2026-12-03",
    "1.11.0": "2026-12-07",
    "1.11.1": "2026-12-10",
    "1.11.2": "2026-12-12",
    "1.11.3": "2026-12-13",
    "1.12.0": "2026-12-13",
    "1.19.0": "2026-12-14",
    "1.18.0": "2026-12-14",
    "1.17.0": "2026-12-14",
    "1.16.0": "2026-12-14",
    "1.15.0": "2026-12-14",
    "1.14.0": "2026-12-14",
    "1.13.0": "2026-12-14"
}
OPTIONS = dict(mode=('system','light','dark'),lang=('auto','zh-CN','zh-TW','en-US','ja-JP','ko-KR','fr-FR','es-ES'),accent=('blue','green','purple'),
               size=('normal','large','larger'),density=('compact','normal','roomy'),motion=('auto','reduce'))
# The deployment log stays separate from editable public announcements.
BUILTIN = [
    ('1.19.0', '批量编辑、分组分析与账号安全', '支持题组编辑、组合条件、随机顺序和选项配额。新增分组报表、品牌页面与二次验证，优化手机填写与暂存体验。', 'Bulk editing, group reports and account security', 'Edit groups of questions, combine conditions, shuffle items and set quotas. Compare groups, customize branding and enable two-factor authentication. Improved mobile forms and autosave.'),
    ('1.18.0', '问卷整理、团队任务与报告订阅', '批量整理问卷，分派团队任务，订阅周报和月报。新增报告排版、问卷主题预设和管理员运营数据。', 'Survey folders, tasks and subscriptions', 'Organize surveys in bulk, assign team tasks, subscribe to reports and customize layouts. New survey themes and platform metrics.'),
    ('1.17.0', '报告对比、逻辑视图与大屏设置', '并排查看两期报告，试走问卷分支，自定义大屏布局与轮播，在团队动态中定位问卷。', 'Report comparisons, logic maps and display settings', 'Compare two reports, trace survey paths, customize the live dashboard and find surveys in team activity.'),
    ('1.16.0', '发布检查、答卷复核与数据大屏', '检查题目与跳题路径，按提示复核答卷。新增自动刷新大屏、多语言分享链接和日志筛选导出。', 'Preflight checks, reviews and live dashboards', 'Check branching, review flagged responses and monitor results. Share localized links and export filtered activity logs.'),
    ('1.15.0', '团队模板、问卷设计与收集提醒', '复用项目模板，自定义问卷封面与跳题逻辑。支持收集提醒、地区分组和填写时长分析。', 'Team templates, design and alerts', 'Reuse templates, customize covers and skip logic, set collection alerts and analyze regions and response times.'),
    ('1.14.0', '数据看板与定期报告', '自选展示题目，生成周报和月报，按权限导出 PDF。交叉分析支持分组条形图。', 'Dashboards and scheduled reports', 'Choose questions, generate weekly and monthly reports and export PDFs with permission. Compare groups with bar charts.'),
    ('1.13.0', '团队项目与版本恢复', '邀请成员协作编辑，分别设置查看、发布和导出权限。支持共享筛选、编辑冲突提醒与历史版本恢复。', 'Team projects and version recovery', 'Invite collaborators, set viewing, publishing and export rights, share filters and restore previous versions. Editors are warned about conflicting changes.'),
    ('1.12.0','移动体验与一键导出','优化官网、工作台和后台的布局与切换动效。支持直接导出当前答卷范围、按需附加字段，以及预览统计分享权限。','Mobile experience and one-click exports','Improved navigation, mobile layouts and page transitions. Export the current results with one click, choose extra fields and preview what recipients can see.'),
    ('1.11.3','答卷浏览和导出体验优化','优化页面切换和下拉菜单。连续查看答卷时保持翻页栏稳定，导出时可按权限选取 IP、时间和填写时长。管理员可在用户列表查看和搜索登录账号。','Smoother navigation and response exports','Switch between responses without losing your place. Updated dropdowns and account search. Choose permitted IP and timing fields for Excel exports.'),
    ('1.11.2','统计分享与管理工具','问卷统计可通过链接免登录查看。发布者可分别授权查看单份答卷、开放题原文、IP 地址和导出数据。管理员可重置用户密码、编辑已发布的公告和展示时间。改进了品牌图标上传与页脚预览。',
     'Shared reports and administration','Share results by link without sign-in. Control access to individual responses, written answers, IP addresses and exports separately. Administrators can reset user passwords and edit published announcements and display dates. Improved logo uploads and footer previews.'),
    ('1.11.1','自动保存、断点续填与答卷修改','编辑问卷自动同步云端。未提交的回答可从本机断点继续或重新填写。可按浏览器免登录识别，也可按账号跨设备识别，支持限填一次、重复填写和提交后修改。','Autosave, resume and response editing','Drafts sync automatically. Resume a saved response or start over. Use browser cookies or accounts to manage single responses, repeat submissions and editing.'),
    ('1.0.0','问卷创建与模板中心','官网提供场景模板、试填与收藏，编辑器支持粘贴文本批量录题。',
     'Survey creation and templates','Explore templates, preview a survey, save favorites and import questions from text.'),
    ('1.2.0','云端草稿与答卷管理','上线云端草稿、图片验证码、渠道二维码、答卷复核和筛选导出。',
     'Cloud drafts and response management','Save drafts, verify sign-ins, share channel QR codes, review responses and export filtered results.'),
    ('1.3.0','桌面与手机双端预览','编辑问卷时可切换电脑和手机视图，在发布前检查必答项、题目顺序和显示条件。','Desktop and phone preview','Check required questions, order and display rules on desktop and mobile before publishing.'),
    ('1.7.0','交互式回收趋势','按问卷和来源筛选，用折线图或柱状图查看回收趋势，从月份进入每日明细。',
     'Interactive response trends','Filter by survey and source, switch between lines and bars, and drill down from a month to daily totals.'),
    ('1.9.0','外观、语言与答卷审阅','浅色、深色和跟随系统三种模式，可切换中文和英文界面。新增个人显示偏好、分栏审阅与版本管理。问卷原文保持不变。',
     'Appearance, language and review','Choose light, dark or system mode and switch between English and Chinese. Customize your workspace and review responses side by side. Survey content stays in its original language.'),
    ('1.10.0','多语言问卷与快捷切换','新增日语界面、繁体中文和更多答题语言。右上角可直接选择语言和明暗模式，首次访问默认亮色。发布者可维护问卷译文，按原选项统一统计。',
      'Multilingual surveys and quick settings','Choose a language or toggle the theme in the header. Light mode is the default. Publish survey translations and combine responses under the original options.'),
    ('1.10.1','问卷权限与界面优化','发布者可以限制复制和导出、隐藏分享入口、关闭申请或暂停共享。优化了语言菜单和首页试填预览。模板中心新增多样题型组合和真实问卷缩略图。','Survey permissions and interface improvements','Owners can restrict copying and exports, hide sharing controls, block new requests or pause shared access. Updated the language menu and interactive preview. Survey templates now use varied question types and live thumbnails.'),
    ('1.11.0','分页设计、答题权限与交叉分析','编辑器支持拖拽排序、撤销重做和个人题库。新增滑块、排序、图片选择、签名和附件题。可设置答题口令和填写次数，按多项条件比较回答。修复模板卡片越界。','Survey design, access and cross-tabs','Reorder questions, undo edits, save questions and create pages. Use sliders, ranking, image choices, signatures and attachments. Set access rules and compare groups. Fixed overflowing template cards.')
]
JAPANESE={
 '1.19.0':('一括編集・グループ比較・アカウント保護','複合条件、ランダム表示、選択肢別の定員、グループ別レポート、ブランド設定と二要素認証に対応。スマホでの回答と一時保存を改善しました。'),
 '1.18.0':('アンケート整理・チームタスク・レポート購読','一括整理、タスクの割り当て、週報と月報の購読、レポートの書式、テーマと運営指標に対応しました。'),
 '1.17.0':('レポート比較・分岐図・表示設定','2期間の比較、分岐の確認、モニター設定とチーム履歴からの移動に対応しました。'),
 '1.16.0':('公開前チェック、回答確認とモニター','分岐の確認、回答の再確認、自動更新モニター、多言語リンクと操作ログ出力に対応しました。'),
 '1.15.0':('チームテンプレート・デザイン・通知','テンプレートの再利用、表紙と分岐の設定、収集通知、地域と回答時間の分析に対応しました。'),
 '1.14.0':('ダッシュボードと定期レポート','設問を選び、週報・月報を作成して権限に応じて PDF を出力できます。クロス集計にグループ別棒グラフを追加しました。'),
 '1.13.0':('チームプロジェクトとバージョンの復元', 'メンバーを招待し、閲覧・公開・出力権限を個別に設定できます。フィルター共有、編集の競合通知、以前のバージョンの復元に対応しました。'),
 '1.12.0':('モバイル表示とワンクリック出力','画面の切り替えとスマートフォン表示を改善しました。絞り込み結果の出力、追加項目の選択、共有権限のプレビューができます。'),
 '1.11.3':('回答の閲覧と出力を改善','ページの切り替えや選択メニューを改善しました。回答を連続して閲覧でき、権限に応じて IP アドレスや日時を出力できます。管理者はログイン名を検索できます。'),
 '1.11.2':('集計の共有と管理機能','リンクからログインせずに集計結果を閲覧できます。個別回答、自由記述、IPアドレスの閲覧とデータ出力を個別に許可できます。管理者は利用者のパスワードを再設定し、公開中のお知らせや表示日時を編集できます。ロゴのアップロードとフッターのプレビューも改善しました。'),
 '1.11.1':('自動保存と回答の再開・修正','下書きを自動保存します。回答の再開とやり直しに対応し、1回のみ、複数回、送信後の修正から選択できます。'),
 '1.3.0':('パソコンとスマートフォンのプレビュー','公開前に必須項目や設問の順番、表示条件を確認できます。'),
 '1.11.0':('ページ分割と回答制限、クロス集計','設問の並べ替えと取り消し、質問集、画像選択や署名などの新しい設問形式に対応しました。テンプレートの表示崩れを修正しました。'),
 '1.10.1':('アンケートの権限と画面の改善','コピーと出力の制限、共有ボタンの非表示、新規申請と共有の停止ができます。言語メニューと回答プレビューを改善し、テンプレートの設問形式とサムネイルを刷新しました。'),
 '1.0.0':('アンケート作成とテンプレート','テンプレートのプレビュー、お気に入り登録、テキストからの質問の一括取込に対応しました。'),
 '1.2.0':('クラウド下書きと回答管理','クラウド保存、画像認証、配布経路別のQRコード、回答の確認と絞り込み出力に対応しました。'),
 '1.7.0':('回答数の推移','アンケートと回答元で絞り込み、折れ線グラフや棒グラフで推移を確認できます。月別から日別への切り替えも可能です。'),
 '1.9.0':('表示設定と回答の確認','外観と表示言語の設定、回答の並列表示、更新情報の管理を追加しました。'),
 '1.10.0':('多言語アンケートと表示切り替え','日本語に対応しました。画面右上から言語や外観を直接変更できます。初期設定はライトモードです。アンケートの翻訳を公開しても、回答は元の選択肢にまとめて集計されます。')
}

def init(db):
    db.executescript("""
    CREATE TABLE IF NOT EXISTS appearance(name TEXT PRIMARY KEY,prefs TEXT NOT NULL);
    CREATE TRIGGER IF NOT EXISTS appearance_rename AFTER UPDATE OF name ON users BEGIN
        UPDATE appearance SET name=new.name WHERE name=old.name;
    END;
    CREATE TABLE IF NOT EXISTS release_notes(
        id INTEGER PRIMARY KEY, version TEXT UNIQUE NOT NULL, released TEXT NOT NULL,
        title TEXT NOT NULL, content TEXT NOT NULL, title_en TEXT NOT NULL, content_en TEXT NOT NULL,
        state TEXT NOT NULL, revision INTEGER NOT NULL DEFAULT 1, builtin INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS release_display(
        note_id INTEGER PRIMARY KEY REFERENCES release_notes(id) ON DELETE CASCADE,
        display_time TEXT NOT NULL
    );
    """)
    columns={r[1] for r in db.execute('PRAGMA table_info(release_notes)')}
    for column in ('title_ja','content_ja'):
        if column not in columns:
            db.execute("ALTER TABLE release_notes ADD COLUMN "+column+" TEXT NOT NULL DEFAULT ''")
    for row in BUILTIN:
        db.execute("""INSERT OR IGNORE INTO release_notes(version,released,title,content,title_en,content_en,state,builtin)
                    VALUES (?,?,?,?,?,?,'published',1)""",(row[0],PRODUCT_DATES[row[0]],*row[1:]))
        db.execute("""UPDATE release_notes SET title_ja=?,content_ja=?
                       WHERE version=? AND builtin=1 AND revision=1 AND title_ja=''""",(*JAPANESE[row[0]],row[0]))

def prefs(db,user):
    if not user: return None
    row=db.execute('SELECT prefs FROM appearance WHERE name=?',(user,)).fetchone()
    return json.loads(row[0]) if row else None

def handle(h,db,path,body,user,admin,post):
    if path=='/api/preferences':
        check(post and user,'请先登录',401)
        check(body.get('account')==user,'账号已变更，请重新登录',409)
        values=body.get('prefs')
        check(type(values)==dict and set(values)==set(OPTIONS) and all(values[k] in choices for k,choices in OPTIONS.items()),'显示偏好无效')
        db.execute('INSERT OR REPLACE INTO appearance VALUES (?,?)',(user,json.dumps(values)))
        db.commit()
        h.reply(dict(saved=True))
        return True
    if path!='/api/releases':return False
    if not post:
        condition="" if admin else "WHERE state='published'"
        rows=db.execute('SELECT n.*,d.display_time FROM release_notes n LEFT JOIN release_display d ON n.id=d.note_id '+condition)
        # A draft or withdrawn note must not reveal its editorial date to visitors.
        dates=PRODUCT_DATES.copy()
        items=[dict(r) for r in rows]
        for item in items:
            display=item.pop('display_time') or PRODUCT_DATES.get(item['version'],item['released'])
            item['released'],_,item['displayTime']=display.partition(' ')
            if item['state']=='published':
                dates[item['version']]=item['released']
        items.sort(key=lambda r:(r['released'],r['displayTime'],tuple(int(n) for n in r['version'].split('.')),r['id']),reverse=True)
        h.reply(dict(version=VERSION,items=items,dates=dates))
        return True
    check(admin,'仅平台管理员可用',403)
    h.rate('editorial',40)
    db.execute('BEGIN IMMEDIATE')
    action=body.get('action')
    item_id=body.get('id')
    check(type(item_id)==int and item_id>=0 and action in ('save','publish','withdraw'))
    row=db.execute('SELECT * FROM release_notes WHERE id=?',(item_id,)).fetchone() if item_id else None
    check(not item_id or (row and type(body.get('revision'))==int and body['revision']==row['revision']),'内容已更新，请刷新重试',409)
    detail=''
    if action=='save':
        if 'released' in body or 'displayTime' in body:
            day,clock=body.get('released'),body.get('displayTime','')
            check(isinstance(day,str) and isinstance(clock,str) and re.fullmatch(r'[0-9]{4}-[0-9]{2}-[0-9]{2}',day)
                  and (not clock or re.fullmatch(r'[0-9]{2}:[0-9]{2}',clock)),'请填写有效的展示日期和时间')
            detail=day+(' '+clock if clock else '')
            try:
                datetime.fromisoformat(detail)
            except ValueError:
                check(False,'请填写有效的展示日期和时间')
            check(detail<=date()[:16],'展示时间不能晚于当前时间')
        check(isinstance(body.get('version'),str),'请输入有效版本号')
        version=body['version'].strip()
        check(re.fullmatch(r'\d{1,3}\.\d{1,3}\.\d{1,3}',version),'请输入有效版本号')
        check(not db.execute('SELECT 1 FROM release_notes WHERE version=? AND id<>?',(version,item_id)).fetchone(),'版本号已存在',409)
        values=[]
        for key,limit in [('title',80),('content',1500),('title_en',120),('content_en',2400),('title_ja',120),('content_ja',2400)]:
            check(isinstance(body.get(key,''),str),'请填写标题与内容并检查长度')
            value=body.get(key,'').strip()
            check(len(value)<=limit and (value or key.endswith(('_en','_ja'))),'请填写标题与内容并检查长度')
            values.append(value)
        check(bool(values[2])==bool(values[3]),'请完整填写英文标题和内容，或均留空')
        check(bool(values[4])==bool(values[5]),'请完整填写日文标题和内容，或均留空')
        if row:
            check(version==row['version'],'已保存的版本号不可更改')
            db.execute("""UPDATE release_notes SET title=?,content=?,title_en=?,content_en=?,title_ja=?,content_ja=?,revision=revision+1 WHERE id=?""",(*values,item_id))
        else:
            item_id=db.execute("""INSERT INTO release_notes (version,released,title,content,title_en,content_en,title_ja,content_ja,state)
                               VALUES (?,'',?,?,?,?,?,?,'draft')""",(version,*values)).lastrowid
        if detail:
            db.execute('INSERT OR REPLACE INTO release_display VALUES (?,?)',(item_id,detail))
    else:
        check(row and row['state']==('draft' if action=='publish' else 'published'),'公告状态已变化',409)
        version=row['version']
        released=row['released'] or date()[:10]
        db.execute('UPDATE release_notes SET state=?,released=?,revision=revision+1 WHERE id=?',
                    ('published' if action=='publish' else 'draft',released,item_id))
    log(db,user,dict(save='保存版本公告',publish='发布版本公告',withdraw='撤回版本公告')[action],version,detail)
    db.commit()
    h.reply(dict(id=item_id))
    return True
