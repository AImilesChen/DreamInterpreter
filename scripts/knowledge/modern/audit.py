"""Compare this local review with the exact pre-edit candidate snapshot."""
import hashlib
import json
import re
import statistics
import zipfile
from collections import Counter
from build import BASE, OUT, table, write, rows
from verify import check

PIN = "19f616dc6b9a98523b1e3de69fb65b1c7adf481e0385dd7f7c1117236be326ee"


def measurements(records):
    scenes = [s for r in records for s in r["scenes"]]
    counts = [len(" ".join([r["meaning"], *r["scenes"], r["question"]]).split()) for r in records]
    return {
        "独立词条": len(records),
        "英文正文词数中位数": statistics.median(counts),
        "两个情境都含有 can、could、may 或 might 的条目": sum(
            all(re.search(r"\b(can|could|may|might)\b", s, re.I) for s in r["scenes"]) for r in records),
        "不足 10 词的场景（用于定位缺少细节的短句）": sum(len(s.split())<10 for s in scenes),
        "与释义完全相同的摘要": sum(r["meaning"]==r["seo"]["description"] for r in records),
        "内部链接数": sum(len(r["related"]) for r in records),
        "英文词头、复数和别名总数": len({a for r in records for a in r["aliases"]})
    }


def fields(row):
    return dict(释义=row["meaning"],场景一=row["scenes"][0],场景二=row["scenes"][1],
                反思问题=row["question"],摘要=row["seo"]["description"],
                关联词=" | ".join(row["related"]),检索词=" | ".join(row["aliases"]))


def main():
    check()
    source = (BASE/"audit-baseline-500.jsonl").read_bytes()
    if hashlib.sha256(source).hexdigest()!=PIN:
        raise ValueError("Wrong comparison snapshot")
    before = [json.loads(s) for s in source.splitlines()]
    after = [json.loads(s) for s in (OUT/"plan-500.jsonl").read_text("utf8").splitlines()]
    special = dict(rows("snippets.tsv"))
    counts = Counter()
    detail = [["项目标识","分类","字段","修改前","修改后"]]
    ledger = [["项目标识","分类","修改字段","词义提示","释义","场景一","场景二","反思问题","摘要来源","关联词","上线审批"]]
    for a,b in zip(before,after,strict=True):
        for f in ("slug","category","source_ids","canonical_path","review","publishable"):
            assert a[f]==b[f],(b["slug"],f)
        x,y=fields(a),fields(b)
        changes = [k for k,v in x.items() if y[k]!=v]
        assert {"场景一","场景二"}.intersection(changes) and "摘要" in changes
        counts.update(changes)
        for k in changes:
            detail.append([b["slug"], b["category"],k,x[k],y[k]])
        ledger.append([b["slug"],b["category"],"、".join(changes),b["sense"],b["meaning"],
                       *b["scenes"],b["question"],"单独撰写" if b["slug"] in special else "简释和反思问题",
                       y["关联词"],"未发布"])
    old,new = measurements(before),measurements(after)
    report = [
        "# PRD 梦境词库 500 条内容审核",
        "范围为后台 20 类候选主题，每类 25 条。保留原有标识、分类、建议路径和来源编号。此次用当前会话逐条审校，在本地复核数据。没有使用项目付费 API、用户日记或线上服务。",
        "## 内容修改",
        f"修改了 {counts['释义']} 个开头、{counts['场景一']+counts['场景二']} 个情境和 {counts['反思问题']} 个反思问题。另调整 {counts['关联词']} 条的相关链接和 {counts['检索词']} 条的搜索词。每个词条至少修改了一个场景。",
        f"所有摘要均已更新。{len(special)} 条单独编写，{500-len(special)} 条选用完整简释和反思问题。文案仍是供查词与后续编辑使用的短稿，未发布成网页。",
        "| 检查项 | 审核前 | 审核后 |","|---|---:|---:|",
        *[f"| {k} | {v:g} | {new[k]:g} |" for k,v in old.items()],
        "## 典型修改",
        "- Shark 区分实际看见的场景和对可能发生之事的担忧。Grandfather 把旧钥匙与当事人的记忆联系起来，避免强加单一寓意。",
        "- Doctor、Pregnancy、Funeral 和 Former Partner 明确梦境解读的边界。涉及失去和恐惧的条目允许读者按自己的意愿回想。",
        "- 各场景均为虚构。候选内容不引入未经许可的案例或历史预言。可选宗教出处单独存放，不作为现代释义的论据。",
        "## 如何查阅",
        "review-500.csv 每个主题一行，changes-500.csv 按修改字段列出原文和新文。两表均可按项目标识筛选。所有正文与导出数据已通过 verify.py。词数和句式统计用于定位问题，不表示质量评分，字面去重也不能排除语义相似。",
        "needs_review 和 publishable=0 保持原值。此次完成的是编辑审校，不代表人工终审、真实用户验证或公开发布。"
    ]
    write("quality-review.md","\n\n".join(report).replace("|\n\n|","|\n|")+"\n")
    table("changes-500.csv",detail)
    table("review-500.csv",ledger)
    with zipfile.ZipFile(BASE/"modern-editorial.zip") as src, zipfile.ZipFile(
            BASE/"reviewed-500.zip","w",zipfile.ZIP_DEFLATED) as out:
        for name in src.namelist():
            out.writestr(name,src.read(name))
        for name in ("quality-review.md","changes-500.csv","review-500.csv"):
            out.write(OUT/name,name)
    with zipfile.ZipFile(BASE/"reviewed-500.zip") as z:
        assert not z.testzip()
        for name in z.namelist():
            assert z.read(name)==(OUT/name).read_bytes()
    print(counts, len(special), new)


if __name__ == "__main__":
    main()
