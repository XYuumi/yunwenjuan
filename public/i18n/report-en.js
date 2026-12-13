// Only platform labels are translated. Survey content and responses remain in the source language.
;(()=>{
 window.words({
 '间':'rooms','年':'years','人':'people','元':'CNY',
 '调查结果':'Survey results','请输入发布者分享的链接，申请查看问卷结果。':'Enter the link shared by the publisher to request access to results.',
 '输入问卷链接':'Enter survey link','申请访问权限':'Request access','申请权限':'Request access','仅查看':'View only','查看并导出 Excel':'View and export to Excel',
 '申请理由':'Reason for access','请说明身份及用途，方便发布者审核':'Tell the publisher who you are and how you plan to use these results.',
 '提交申请':'Send request','权限申请审核中':'Request pending','需要访问权限':'Access required','仅限获授权的用户查看此问卷结果。':'Only authorized users may view these results.',
 '刷新状态':'Refresh status','登录并申请权限':'Sign in to request access',
 '提交时间':'Submitted','提交 IP':'IP address','未记录':'Not recorded','开始时间':'Started','填写时长':'Duration','来源':'Source','问卷编号':'Response ID','提交渠道':'Channel','旧版补充信息':'Additional information',
 '暂无数据':'No data','选项':'Option','人数':'Count','回答人数':'Respondents','选择人次':'Selections','占比':'Share','人数比':'People %','人次比':'Picks %','人数占比':'Respondent share','人次占比':'Selection share',
 '平均值':'Mean','中位数':'Median','最小值':'Minimum','最大值':'Maximum','数值分布':'Distribution',
 '1 至 5 分依次表示非常不同意至非常同意，同意率按 4 或 5 分计算。':'The scale runs from 1 (strongly disagree) to 5 (strongly agree). Ratings of 4 or 5 count as agreement.',
 '空白建议统一显示为“无”':'Blank suggestions appear as “None”.','无':'None','暂无回答':'No responses','未答或跳过':'Skipped or unanswered',
 '旺季':'Peak season','淡季':'Low season','淡季现金流为负':'Negative cash flow during low season','近三年淡季整月停业':'Closed for a full month in low season in the last three years',
 '数值单选':'Numeric choice','单选':'Single choice','单选题':'Single choice','多选题':'Multiple choice','下拉选择':'Dropdown','判断题':'Yes / No','单行填空':'Short answer','多行填空':'Long answer','数字题':'Number','邮箱':'Email','日期':'Date','星级评分':'Star rating','推荐度':'Recommendation','矩阵量表':'Matrix','数值对比':'Numeric comparison','组合题':'Combined question',
 '交叉分析需要一道单选类分组题及另一道选择题':'Cross-tabulation requires one single-choice question to group by and another choice question.',
 '交叉分析':'Cross-tabs','按此题分组':'Group by','比较这道题':'Compare with','分组选项':'Group','样本':'Sample',
 '每格显示人数与组内比例，只计两题均有作答的样本。多选时比例之和可能大于 100%。':'Cells show counts and percentages within each group. Only responses to both questions count. Multiple-choice percentages may exceed 100%.',
 '待跟进':'Follow up','已核实':'Verified','标记异常':'Flagged','建议复核':'Needs review','未标记':'Unmarked','用时超过 1 小时':'Over 1 hour',
 '原始 Excel':'Original Excel file','保留原始工作簿及其格式':'Keep the original workbook and formatting.','在线新增全量':'All online responses','全部在线答卷，沿用问卷列格式':'All online responses with the original survey columns.',
 '当前筛选结果':'Filtered results','仅选中的原始数据，单独生成工作表':'Matching historical responses in a separate worksheet.','仅选中的在线答卷，含开放题':'Matching online responses, including open-ended answers.',
 '导出 Excel':'Export Excel','查看导出字段':'Show included fields','不包含提交 IP、复核记录或内部渠道信息。':'Excludes IP addresses, review history and internal channel details.','确认下载':'Download file','下载失败':'Download failed',
 '渠道转化':'Channels','打开链接':'Opens','开始填写':'Starts','成功提交':'Submissions','未区分':'Unattributed','打开':'Opens','开始':'Starts','提交':'Submit','开始率':'Start rate','完成率':'Completion rate','提交转化率':'Conversion','查看答卷':'View responses',
 '按访问会话统计全部渠道，排除试填和已识别的链接预览。未带渠道标记的访问归入未区分。早期没有访问记录的答卷不补算打开与开始次数。':'Counts are per session across all channels. Tests and detected link previews are excluded. Untagged visits are unattributed. Opens and starts are unavailable for earlier responses without tracking.',
 '开始率为开始数占打开数的比例，完成率为提交数占开始数的比例，提交转化率为提交数占打开数的比例。':'Start rate is starts divided by opens. Completion rate is submissions divided by starts. Conversion is submissions divided by opens.',
 '两组使用相同的非日期条件。变化值为 B 减 A，选项占比按该组本题作答人数计算。开放题对比作答率。':'Both periods use the same non-date filters. Change is B minus A. Shares use the number of respondents who answered each question. Open questions compare response rates.',
 '旺季均值':'Peak-season mean','淡季均值':'Low-season mean','均值':'Mean','作答率':'Response rate','统计项':'Metric','变化':'Change',
 '图表过长，请使用打印报告保存为 PDF':'This chart is too tall. Print the report to PDF instead.','图表生成失败':'Could not generate chart',
 '答卷复核':'Review','暂无自动复核提示':'No automatic flags','复核标记不会删除答卷或改变有效份数。':'Review labels do not remove responses or change valid counts.',
 '复核状态':'Review status','添加备注（可选）':'Optional note','复核备注':'Review note','保存记录':'Save review','已保存复核记录':'Review saved',
 '原始问卷':'Historical','在线提交':'Online','答卷详情':'Response details','答卷列表':'Response list','↑ ↓ 切换答卷':'↑ ↓ Navigate responses',
 '原表仅含提交日期。IP 和精确时间由管理员补充，空缺项表示尚未导入。':'The source file has dates only. Administrators can import IPs and exact times. Blank fields have not been imported.',
 '上一份':'Previous','下一份':'Next','答卷明细':'Responses','倒序':'Descending','正序':'Ascending','简要列表':'List view','完整表格':'Full table',
 '用时过短或超过 1 小时、同一 IP 或至少三题作答完全相同的答卷会提示复核。共用网络也会出现相同 IP，请结合详情判断。':'Review flags indicate a short duration, more than an hour, a shared IP or identical answers across at least three questions. Check details before deciding, as shared networks can use one IP.',
 '查看详情 ›':'View ›','详情':'Details','查看详情':'View details','每页 15 份':'15 per page','上一页':'Previous page','下一页':'Next page',
 '统计分析':'Analytics','刷新':'Refresh','分享':'Share','导出权限审核中':'Export request pending','申请导出权限':'Request export access','选择问卷':'Select survey','在线新增':'Online',
 '逐题统计':'Questions','日期对比':'Compare dates','发放':'Sent','回收':'Returned','有效':'Valid','回收率':'Return rate','有效回收率':'Valid return rate',
 '批量导入 IP 与时间':'Import IPs and timestamps','至':'to','提交起始日期':'Submitted from','提交截止日期':'Submitted through','对比起始日期':'Compare from','对比截止日期':'Compare through',
 '搜索编号、回答或日期':'Search ID, answer or date','筛选题目':'Filter by question','按题目筛选':'Filter by question','渠道':'Channel','全部渠道':'All channels','全部复核状态':'All review statuses','有提示且未处理':'Flagged, not reviewed','提交日期':'Submission date','B 组':'Group B','A 组':'Group A',
 '已保存方案':'Saved filters','保存方案':'Save filter','删除方案':'Delete filter','清除筛选':'Reset filters','所有选项':'All options','我的筛选方案':'My saved filters','保存筛选方案':'Save filter','方案名称':'Filter name','例如，第一轮回收':'e.g. First round',
 '仅自己可见，按问卷和数据来源分别保存。':'Private to you. Filters are saved separately by survey and data source.','保存':'Save','已保存筛选方案':'Filter saved','方案已删除':'Filter deleted','关键词':'Keyword',
 '起始日期不能晚于截止日期':'The start date must be on or before the end date.','请选择 B 组的起止日期':'Choose dates for group B.','未找到匹配的答卷':'No matching responses','暂未收到答卷':'No responses yet',
 '题目定位':'Jump to question','快速定位题目':'Jump to question','条形图':'Bar chart','环形图':'Donut chart','打印统计报告':'Print report','下载量表图表 PNG':'Download scale chart as PNG','下载图表 PNG':'Download chart as PNG',
 '仅平台管理员可以补录历史信息':'Only administrators can import historical metadata.','下载 CSV 模板':'Download CSV template','常住地':'Residence','所在区域':'Area','原始日期':'Original date',
 '，精确到秒。可只填 IP 或提交时间，填写同一天的开始时间和提交时间，系统会自动计算填写时长。空白字段保留原值。':'. IPs and submission times can be imported separately. Enter both times on the same date to calculate duration. Blank fields retain their existing values.',
 '选择文件':'Choose file','支持 CSV、TSV 或从 Excel 粘贴':'CSV, TSV or pasted Excel rows','导入内容':'Import data','填写时长 = 提交时间 − 开始时间。例如 09:30:10 开始，09:32:35 提交，时长为 145 秒。缺少任一时间时，时长显示为未记录。':'Duration = submission time minus start time. From 09:30:10 to 09:32:35 takes 145 seconds. If either time is missing, duration is not recorded.',
 '允许覆盖已有的 IP 或时间':'Overwrite existing IPs or times','校验并预览':'Validate and preview','确认导入':'Confirm import','已编辑导入内容':'Import data edited',
 '管理员登录已过期，请刷新页面并重新登录后下载。':'Your administrator session expired. Refresh and sign in again to download.',
 '暂时无法获取模板，请刷新重试，或使用网站目录中“导入模板”文件夹内的 CSV。':'Template unavailable. Refresh and retry, or use the CSV from the server template directory.',
 '请选择 300 KB 以内的 CSV 或 TSV 文本文件':'Choose a CSV or TSV file up to 300 KB.','本批未写入，请修正后重新校验。':'Nothing was saved. Fix errors and validate again.',
 '预计填写时长':'Estimated duration','没有需要更新的记录，空白或相同的值会自动跳过。':'No changes. Blank and unchanged fields are skipped.',
 '请上传 CSV 或粘贴含表头的表格，最多 10 万字符':'Upload a CSV or paste a table with headers, up to 100,000 characters.','请使用模板表头，保留问卷编号、提交日期及至少一项待导入字段':'Use the template headers. Keep the response ID, submission date and at least one field to import.',
 '行数过多，请检查文件':'Too many rows. Check your file.','未找到数据行，请连同表头复制':'No rows found. Include the header row.','数据已变化或无可导入内容，请重新预览':'Data changed or nothing remains to import. Preview again.','记录或导入内容已变化，请重新预览':'Data changed. Preview again.',
 '请填写方案名称，最多 32 个字符':'Enter a filter name of up to 32 characters.','筛选条件无效或过长':'Filters are invalid or too long.','最多保存 25 个方案，请先删除旧方案':'You can save up to 25 filters. Delete an older one first.',
 '仅发布者或管理员可以复核':'Only publishers and administrators can review responses.','找不到该份答卷':'Response not found.','请检查复核状态和备注':'Check the review status and note.','尚未获得导出权限':'Export access required.','请选择有效的答卷':'Select valid responses.','数据已变化，请刷新页面':'Data changed. Refresh the page.',
 '请填写申请理由':'Enter a reason for your request.','已有对应权限':'You already have this access.','已有待审核申请':'A request is already pending.'
 })
 const pattern=window.wordsPattern
 const scales={'非常不同意':'Strongly disagree','不同意':'Disagree','一般':'Neutral','同意':'Agree','非常同意':'Strongly agree'}
 pattern(/^申请状态 · (待审核|已通过|已拒绝|已撤销)$/,(_,s)=>'Status · '+({'待审核':'Pending','已通过':'Approved','已拒绝':'Rejected','已撤销':'Revoked'})[s])
 pattern(/^作答 (\d+) 人\s*·\s*未答或跳过 (\d+) 人(.*)$/,(_,n,m,extra)=>{
  const total=extra.match(/共 (\d+) 次选择/),avg=extra.match(/均分 ([\d.]+)/),nps=extra.match(/NPS ([-\d.]+)/)
  return n+' answered · '+m+' skipped'+(total?' · '+total[1]+' selections. People % uses respondents and can sum to over 100%. Picks % uses all selections.'+(extra.includes('环图')?' The donut shows selection shares.':''):'')+(avg?' · Mean '+avg[1]:'')+(nps?' · NPS '+nps[1]:'')
 })
 pattern(/^(非常不同意|不同意|一般|同意|非常同意) · (\d+) 人$/,(_,s,n)=>scales[s]+' · '+n)
 pattern(/^均分 (.+?)\s+同意率 (.+)$/,(_,m,r)=>'Mean '+m+' · Agreement '+r)
 pattern(/^(\d+) 分\s+(\d+) 人$/,(_,p,n)=>p+' pts · '+n)
 pattern(/^(旺季|淡季) · (\d+) 人$/,(_,t,n)=>(t==='旺季'?'Peak':'Low')+' season · '+n)
 pattern(/^([AB] · )?(\d+) 人$/,(_,p,n)=>(p||'')+n)
 pattern(/^(?:([AB]) 组 · )?(\d+) 份$/,(_,s,n)=>(s?'Group '+s+' · ':'')+n+(n==='1'?' response':' responses'))
 pattern(/^(\d+) 秒$/,(_,n)=>n+' s')
 pattern(/^用时不足 (\d+) 秒$/,(_,n)=>'Under '+n+' s')
 pattern(/^相同作答 (\d+) 份$/,(_,n)=>n+' identical responses')
 pattern(/^同一 IP (\d+) 份$/,(_,n)=>n+' responses from one IP')
 pattern(/^处理记录 \((\d+)\) · 添加记录$/,(_,n)=>'Review history ('+n+') · Add review')
 pattern(/^筛选范围 · (\d+) 行 × (\d+) 列$/,(_,n,m)=>'Selection · '+n+' rows × '+m+' columns')
 pattern(/^(开始率|完成率|提交转化率) (.+)$/,(_,s,v)=>window.translateText(s)+' '+v)
 pattern(/^([-+\d.]+) 个百分点$/,(_,n)=>n+' pp')
 pattern(/^在线收集 (\d+) 份。(.*)$/,(_,n,more)=>'Online responses · '+n+(more?'. Historical data is counted separately. See open-ended comments in details. Excel keeps the original columns.':''))
 pattern(/^已补充 IP (\d+) 份 · 精确提交时间 (\d+) 份$/,(_,n,m)=>n+' IP addresses · '+m+' exact submission times')
 pattern(/^已更新 (\d+) 份历史答卷$/,(_,n)=>'Updated '+n+' historical responses')
 pattern(/^有复核提示 \((\d+)\)$/,(_,n)=>'Review flags ('+n+')')
 pattern(/^(A 组)?匹配 (\d+) \/ (\d+) 份$/,(_,a,n,m)=>(a?'Group A · ':'')+n+' of '+m+' matched')
 pattern(/^(仅 A 组 )?([\d-]+|不限) 至 ([\d-]+|不限)$/,(_,a,b,c)=>(a?'Group A only · ':'')+(b==='不限'?'Any date':b)+' to '+(c==='不限'?'any date':c))
 pattern(/^下载第 (\d+) 题(?:第 (\d+) 行)?图表$/,(_,q,n)=>'Download chart for Q'+q+(n?', row '+n:''))
 const area=s=>s==='常住地'?'residence':'area'
 pattern(/^(游客|住宿经营者)问卷 · (\d+) 份$/,(_,s,n)=>(s==='游客'?'Visitor':'Operator')+' survey · '+n+' responses')
 pattern(/^已填好原表编号、提交日期和(常住地|所在区域)$/,(_,s)=>'Pre-filled with original IDs, submission dates and '+area(s)+'.')
 pattern(/^按编号匹配，核对原始日期和(常住地|所在区域)。地区仅供核对，旧模板仍可用。时间请填北京时间$/,(_,s)=>'Match by ID. Verify the original date and '+area(s)+'. Location is optional for verification. Older templates still work. Use Beijing time')
 pattern(/^请连表头一起粘贴，或选择文件\s+问卷编号,提交日期,(常住地|所在区域),提交IP,提交时间,开始时间$/,()=> 'Paste rows with the original template headers, or choose a CSV file.')
 pattern(/^待更新 (\d+) 份 · 跳过 (\d+) 份 · 错误 (\d+) 行$/,(_,a,b,c)=>a+' to update · '+b+' skipped · '+c+' invalid rows')
 pattern(/^确认导入 (\d+) 份$/,(_,n)=>'Import '+n+' rows')
 pattern(/^第 (\d+) 行格式错误，请检查引号和分隔符$/,(_,n)=>'Row '+n+' has invalid quoting or separators.')
 const errors={'原表问卷编号缺失或重复':'Missing or duplicate original response ID.','提交日期应为 YYYY-MM-DD，请保留模板中的日期':'Keep the original date in YYYY-MM-DD format.','列数与表头不符，请保留空列或整列删除':'Column count differs from the header. Keep empty columns or remove entire columns.','编号不属于当前问卷，请核对原表':'This ID does not belong to this survey.','同一编号出现多次':'Duplicate response ID.','请填写有效的 IPv4 或 IPv6 地址':'Enter a valid IPv4 or IPv6 address.','请填写提交时间，开始时间不能晚于提交时间':'Provide the submission time and ensure the start is not later.'}
 pattern(/^第 (\d+) 行 (.*?)　(.+)$/,(_,n,id,msg)=>{
  let explanation=errors[msg]
  if(!explanation){
   const field=msg.startsWith('开始')?'Start time':'Submission time'
   if(msg.includes('已有不同记录'))explanation='A value already exists. Enable overwrite to replace it.'
   else if(msg.includes('原日期为'))explanation='Expected submission date '+msg.slice(-10)+'.'
   else if(msg.includes('原表为'))explanation='Location mismatch. Check the row against the source.'
   else if(msg.includes('填写到秒'))explanation=field+' must use HH:mm:ss.'
   else if(msg.includes('超出有效时间范围'))explanation=field+' is out of range.'
   else if(msg.includes('原始提交日期不符'))explanation=field+' does not match the submission date.'
  }
  return 'Row '+n+' · '+id+' · '+(explanation||'Check this row against the template.')
 })
})()
