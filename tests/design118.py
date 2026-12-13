"""Round-trip theme settings through the same schema used for publishing and restoring."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from backend.surveys.models import custom_schema, Problem
from backend.collaboration.revisions import as_draft, shared_content


question = dict(kind='text', title='Notes')


def publish(design):
    return custom_schema(dict(title='Feedback', questions=[question], design=design))


legacy = dict(accent='#2255d7', font='sans', back='dots', cover='')
assert 'design' not in publish({})
assert publish(legacy)['design'] == legacy
for shape, spacing, align, position in [
    ('soft', 'normal', 'left', 'center'),
    ('round', 'airy', 'center', 'top'),
    ('crisp', 'compact', 'left', 'bottom'),
]:
    style = dict(legacy, shape=shape, spacing=spacing, align=align, position=position)
    schema = publish(dict(style, ignored='not a setting'))
    assert schema['design'] == style
    assert custom_schema(shared_content(as_draft(schema))) == schema

for key in ('shape', 'spacing', 'align', 'position', 'accent', 'font', 'back'):
    for bad in (None, 'arbitrary', 0, ['soft'], {}):
        try:
            publish({**legacy, key: bad})
        except Problem as error:
            assert error.args[0] == 400
        else:
            raise AssertionError((key, bad))
print('PASS legacy and custom themes, shared draft and revision schema, invalid values')
