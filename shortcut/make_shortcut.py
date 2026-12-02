# Build "Maps to Waze.shortcut" (unsigned). Sign it on a Mac with:
#   shortcuts sign --mode anyone --input build/unsigned.shortcut --output "Maps to Waze.shortcut"
# Flow: Share sheet input (or clipboard) -> Get URLs -> Expand URL -> URL encode -> open the page with go=1.
import os, plistlib, uuid

PAGE = 'https://tarrasse.github.io/gmaps2waze/?go=1&url='
enc_uuid = str(uuid.uuid4()).upper()


def action(ident, params=None):
    return {'WFWorkflowActionIdentifier': ident, 'WFWorkflowActionParameters': params or {}}


text = PAGE + '￼'
actions = [
    action('is.workflow.actions.detect.link', {
        'WFInput': {'WFSerializationType': 'WFTextTokenAttachment', 'Value': {'Type': 'ExtensionInput'}},
    }),
    action('is.workflow.actions.getitemfromlist', {'WFItemSpecifier': 'First Item'}),
    action('is.workflow.actions.url.expand'),
    action('is.workflow.actions.urlencode', {'UUID': enc_uuid, 'WFEncodeMode': 'Encode'}),
    action('is.workflow.actions.gettext', {
        'WFTextActionText': {
            'WFSerializationType': 'WFTextTokenString',
            'Value': {
                'string': text,
                'attachmentsByRange': {
                    '{%d, 1}' % len(PAGE): {
                        'Type': 'ActionOutput', 'OutputUUID': enc_uuid, 'OutputName': 'URL Encoded Text',
                    },
                },
            },
        },
    }),
    action('is.workflow.actions.openurl'),
]

shortcut = {
    'WFWorkflowClientVersion': '2605.0.5',
    'WFWorkflowMinimumClientVersion': 900,
    'WFWorkflowMinimumClientVersionString': '900',
    'WFWorkflowIcon': {'WFWorkflowIconStartColor': 431817727, 'WFWorkflowIconGlyphNumber': 59511},
    'WFWorkflowTypes': ['ActionExtension'],
    'WFWorkflowInputContentItemClasses': ['WFURLContentItem', 'WFStringContentItem'],
    'WFWorkflowNoInputBehavior': {'Name': 'WFWorkflowNoInputBehaviorGetClipboard', 'Parameters': {}},
    'WFWorkflowImportQuestions': [],
    'WFWorkflowActions': actions,
}

here = os.path.dirname(os.path.abspath(__file__))
os.makedirs(os.path.join(here, 'build'), exist_ok=True)
with open(os.path.join(here, 'build', 'unsigned.shortcut'), 'wb') as f:
    plistlib.dump(shortcut, f, fmt=plistlib.FMT_BINARY)
print('wrote shortcut/build/unsigned.shortcut')
