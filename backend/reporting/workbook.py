"""Original files pass through unchanged. Populate the same template for web responses."""
from copy import deepcopy
from io import BytesIO
import re
import statistics
from xml.etree import ElementTree as ET
from zipfile import ZipFile, ZIP_DEFLATED

NS = '{http://schemas.openxmlformats.org/spreadsheetml/2006/main}'
ET.register_namespace('', NS[1:-1])
ET.register_namespace('r','http://schemas.openxmlformats.org/officeDocument/2006/relationships')


def read(cell):
    if cell.get('t') == 'inlineStr':
        return ''.join(t.text or '' for t in cell.iter(NS+'t')) or None
    v = cell.findtext(NS+'v')
    if v is None:
        return None
    return int(v) if v.isdigit() else float(v)


def source(path):
    with ZipFile(path) as z:
        root = ET.fromstring(z.read('xl/worksheets/sheet1.xml'))
        rows = [[read(cell) for cell in row] for row in root.find(NS+'sheetData')]
        assert all(len(row) == len(rows[0]) for row in rows)
        return rows[0], rows[1:]


def write(cell, value):
    for child in list(cell):
        cell.remove(child)
    if isinstance(value, (int,float)):
        cell.set('t','n')
        ET.SubElement(cell,NS+'v').text = str(value)
    else:
        cell.set('t','inlineStr')
        ET.SubElement(ET.SubElement(cell,NS+'is'),NS+'t').text = str(value)


def update_stats(sheets, rows, tourist, migrated=0):
    count = len(rows)
    cells = [{c.get('r'): c for c in sheet.iter(NS+'c')} for sheet in sheets]
    def put(key, value, tab=2):
        write(cells[tab][key],value)
    def label(key):
        return read(cells[2][key])
    def category(i, col, base=None, short=False):
        opt = label(('A' if short else 'B')+str(i))
        n = sum(opt in str(r[col]).split('；') for r in rows) if opt!='合计' else count
        den = count if base is None else base
        put(('B' if short else 'C')+str(i),n)
        put(('C' if short else 'D')+str(i),f'{n/den:.1%}' if den else '—')
    if tourist:
        if not migrated: put('C2','在线补充调查，按实际提交日期记录',1)
        for start,end,col in [(2,4,5),(5,6,10),(7,10,11),(11,15,12),(16,20,15),(21,24,16),(25,27,21)]:
            for i in range(start,end+1):
                category(i,col)
        return
    put('B2',f'{rows[0][1]}—{rows[-1][1]}',1)
    put('C14','仅对旺季上调房价的设施填答，未上调记“—”',1)
    put('B4','含其他业态',1)
    put('B12','是／否／说不清',1)
    for i in [1,49,61]:
        put(f'A{i}',label(f'A{i}').replace('n=54',f'n={count}'))
    for start,end,col in [(3,7,4),(8,12,5),(13,17,7),(18,21,8),(51,52,22),(53,55,23),
                          (56,57,26),(58,59,27),(63,69,24),(72,74,25),(79,82,28)]:
        for i in range(start,end+1):
            category(i,col,sum(r[22]=='是' for r in rows) if col==23 else None,i>=63)
    other=sum(r[5]=='其他' for r in rows)
    if other:
        put('A12',f'含其他 {other} 家')
    def average(col, group):
        return statistics.mean(r[col] for r in group) if group else None
    stats=[]
    for j,col in enumerate([12,14,10,16,18]):
        for delta,letter in enumerate('BC'):
            mean=average(col+delta, rows)
            put(letter+str(25+j),round(mean,1 if j in [0,2,4] else 0))
            stats.append(mean)
    for i,col in [(30,20),(31,21)]:
        n=sum(r[col]=='是' for r in rows)
        put('C'+str(i),f'{n/count:.1%}')
        put('D'+str(i),f'{n}家')
    regional=[]
    for start,col in [(35,4),(43,7)]:
        for i in range(start,start+5):
            group=rows if i==start+4 else [r for r in rows if r[col]==label('A'+str(i))]
            put('B'+str(i),len(group))
            for letter,field in [('C',13),('D',12)]:
                mean=average(field,group)
                put(letter+str(i),round(mean,1) if group else '—')
                if letter=='C' and i!=start+4:
                    regional.append(mean)
    for i,mean in enumerate(stats[:2]+regional+stats[2:],2):
        target=float(read(cells[3]['B'+str(i)]))
        put('C'+str(i),f'{mean:.2f}' if mean is not None else '—',3)
        put('D'+str(i),f'{mean-target:+.2f}' if mean is not None else '—',3)
        put('E'+str(i),'仅供对照' if mean is not None else '无样本',3)


def online_export(path, rows, tourist, migrated=0):
    end,old = ('AE',216) if tourist else ('AC',54)
    count=len(rows)
    out=BytesIO()
    with ZipFile(path) as z, ZipFile(out,'w',ZIP_DEFLATED) as dest:
        names=['xl/worksheets/sheet%d.xml'%i for i in range(1,4 if tourist else 5)]
        sheets=[ET.fromstring(z.read(n)) for n in names]
        data=sheets[0].find(NS+'sheetData')
        samples=list(data)[1:]
        data[:]=[data[0]]
        for i,row in enumerate(rows,2):
            item=deepcopy(samples[(i-2)%len(samples)])
            item.set('r',str(i))
            for c,value in zip(item,row):
                c.set('r',re.sub(r'\d+$',str(i),c.get('r')))
                if i>migrated+1: write(c,value)
            data.append(item)
        for tag in ('dimension','autoFilter'):
            sheets[0].find(NS+tag).set('ref',f'A1:{end}{count+1}')
        update_stats(sheets,rows,tourist,migrated)
        for n in z.namelist():
            if n in names:
                raw=ET.tostring(sheets[names.index(n)],encoding='utf-8')
            elif n=='xl/workbook.xml':
                raw=z.read(n).decode().replace(f'问卷数据{old}份',f'问卷数据{count}份').replace('$%s$%d'%(end,old+1),'$%s$%d'%(end,count+1)).encode()
            else:
                raw=z.read(n)
            dest.writestr(n,raw)
    return out.getvalue()


def empty_template():
    """Minimal OOXML container for standalone installations, with no survey data."""
    out=BytesIO()
    rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships'
    pack='http://schemas.openxmlformats.org/package/2006'
    mime='application/vnd.openxmlformats-officedocument.spreadsheetml.'
    with ZipFile(out,'w',ZIP_DEFLATED) as z:
        z.writestr('[Content_Types].xml',f"""<Types xmlns="{pack}/content-types">
          <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
          <Default Extension="xml" ContentType="application/xml"/>
          <Override PartName="/xl/workbook.xml" ContentType="{mime}sheet.main+xml"/>
          <Override PartName="/xl/styles.xml" ContentType="{mime}styles+xml"/>
          <Override PartName="/xl/worksheets/sheet1.xml" ContentType="{mime}worksheet+xml"/></Types>""")
        z.writestr('_rels/.rels',f'<Relationships xmlns="{pack}/relationships"><Relationship Id="rId1" Type="{rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>')
        z.writestr('xl/_rels/workbook.xml.rels',f"""<Relationships xmlns="{pack}/relationships">
          <Relationship Id="rId1" Type="{rel}/worksheet" Target="worksheets/sheet1.xml"/>
          <Relationship Id="rId2" Type="{rel}/styles" Target="styles.xml"/></Relationships>""")
        z.writestr('xl/workbook.xml',f'<workbook xmlns="{NS[1:-1]}" xmlns:r="{rel}"><sheets><sheet name="问卷数据" sheetId="1" r:id="rId1"/></sheets><definedNames/></workbook>')
        z.writestr('xl/styles.xml',f"""<styleSheet xmlns="{NS[1:-1]}">
          <fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><color rgb="FFFFFFFF"/><sz val="11"/><name val="Calibri"/></font></fonts>
          <fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF2354D6"/><bgColor indexed="64"/></patternFill></fill></fills>
          <borders count="1"><border/></borders>
          <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
          <cellXfs count="3"><xf xfId="0"/><xf xfId="0" fontId="1" fillId="2" applyFont="1" applyFill="1"/><xf xfId="0" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf></cellXfs>
          <cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>""")
        z.writestr('xl/worksheets/sheet1.xml',f"""<worksheet xmlns="{NS[1:-1]}"><dimension ref="A1"/>
          <sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>
          <cols/><sheetData/><autoFilter ref="A1"/></worksheet>""")
    out.seek(0)
    return out

def custom_export(path, headers, rows):
    """Use the original cell styles with an independent, single data sheet."""
    def col(i):
        return (col((i-1)//26) if i>26 else '')+chr(65+(i-1)%26)
    if path is None:
        path=empty_template()
    out=BytesIO()
    with ZipFile(path) as z, ZipFile(out,'w',ZIP_DEFLATED) as dest:
        for name in z.namelist():
            raw=z.read(name)
            if name.startswith('xl/worksheets/sheet') and name!='xl/worksheets/sheet1.xml':
                continue
            if name=='xl/workbook.xml':
                doc=ET.fromstring(raw)
                tabs=doc.find(NS+'sheets')
                tabs[:]=[tabs[0]]
                tabs[0].set('name','问卷数据')
                doc.remove(doc.find(NS+'definedNames'))
                raw=ET.tostring(doc)
            if name in ['[Content_Types].xml','xl/_rels/workbook.xml.rels']:
                doc=ET.fromstring(raw)
                for item in list(doc):
                    if re.search('sheet[23].xml$',item.get('PartName',item.get('Target',''))):
                        doc.remove(item)
                raw=ET.tostring(doc)
            if name=='xl/worksheets/sheet1.xml':
                sheet=ET.fromstring(raw)
                rng=f'A1:{col(len(headers))}{len(rows)+1}'
                for tag in ('dimension','autoFilter'):
                    sheet.find(NS+tag).set('ref',rng)
                cols=sheet.find(NS+'cols')
                cols.clear()
                ET.SubElement(cols,NS+'col',min='1',max=str(len(headers)),width='28',customWidth='1')
                data=sheet.find(NS+'sheetData')
                data.clear()
                for i,row in enumerate([headers,*rows],1):
                    item=ET.SubElement(data,NS+'row',r=str(i))
                    for j,v in enumerate(row,1):
                        write(ET.SubElement(item,NS+'c',r=col(j)+str(i),s='1' if i==1 else '2'),v)
                raw=ET.tostring(sheet)
            dest.writestr(name,raw)
    return out.getvalue()

def append_fields(data, headings, rows):
    """Extend the first worksheet only. With no extras, return the exact input."""
    if not headings: return data
    def column(n):
        letters=''
        while n:
            n,d=divmod(n-1,26)
            letters=chr(65+d)+letters
        return letters
    out=BytesIO()
    with ZipFile(BytesIO(data)) as z, ZipFile(out,'w',ZIP_DEFLATED) as dest:
        sheet=ET.fromstring(z.read('xl/worksheets/sheet1.xml'))
        body=sheet.find(NS+'sheetData')
        assert len(body)==len(rows)+1
        start=len(body[0])
        last=column(start+len(headings))
        cols=sheet.find(NS+'cols')
        for j,label in enumerate(headings,start+1):
            ET.SubElement(cols,NS+'col',min=str(j),max=str(j),width='43' if 'IP' in label else '25',customWidth='1')
        for n,(r,values) in enumerate(zip(body,[headings,*rows]),1):
            for j,v in enumerate(values,start+1):
                write(ET.SubElement(r,NS+'c',r=column(j)+str(n),s=r[0].get('s','0')),v if v is not None else '')
        for tag in ('dimension','autoFilter'):
            sheet.find(NS+tag).set('ref',f'A1:{last}{len(body)}')
        for name in z.namelist():
            value=z.read(name)
            if name=='xl/worksheets/sheet1.xml': value=ET.tostring(sheet)
            if name=='xl/workbook.xml':
                value=value.replace(f'${column(start)}${len(body)}'.encode(),f'${last}${len(body)}'.encode())
            dest.writestr(name,value)
    return out.getvalue()
