const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const React = require('react');
const { act, create } = require('react-test-renderer');
const { frontend, pressable, textOf, uiLoader } = require('./helpers.cjs');

for (const width of [390, 1440])
  test('WhatsApp dashboard controls at ' + width + 'px', async (t) => {
    const file = (name) => path.join(frontend, 'src', name);
    const lead = {
      id: 'demo',
      client_name: 'Lake School',
      chat_id: '129@lid',
      phone: '919000000000',
      status: 'new',
      keyword_matched: 'SchoolIMS',
      automation_paused: false,
      followup_step: 0,
    };
    let settings = {
      enabled: true,
      keywords: ['SchoolIMS'],
      business_hours_start: '09:00',
      business_hours_end: '20:30',
      welcome_message: 'Welcome',
      followup_1_delay_hours: 3,
      followup_2_delay_hours: 21,
      followup_1_message: 'First',
      followup_2_message: 'Second',
    };
    const session = {
      configured: true,
      automationEnabled: true,
      timezone: 'Asia/Kolkata',
      status: 'disconnected',
      testMode: true,
      allowlistCount: 0,
    };
    const api = {
      async get(url, { params } = {}) {
        if (url.endsWith('/session')) return { data: { ...session } };
        if (url.endsWith('/settings')) return { data: settings };
        if (url.endsWith('/leads'))
          return {
            data: {
              keywords: ['SchoolIMS'],
              leads: !params.status || params.status === lead.status ? [{ ...lead }] : [],
            },
          };
        if (url.endsWith('/messages'))
          return {
            data: {
              messages: ['client', 'bot', 'human'].map((sender_type, i) => ({
                id: String(i),
                sender_type,
                created_at: new Date().toISOString(),
                direction: i ? 'outbound' : 'inbound',
                message_type: 'text',
                body: 'Message ' + i,
                delivery_state: 'recorded',
              })),
            },
          };
        throw new Error(url);
      },
      async post(url) {
        session.status = url.endsWith('/start') ? 'qr_ready' : 'logged_out';
        session.qrDataUrl = 'data:image/png;base64,fixture';
      },
      async patch(_, { action }) {
        if (action === 'qualify') lead.status = 'qualified';
        else lead.automation_paused = action === 'pause';
        return { data: lead };
      },
      async put(_, input) {
        settings = input;
        return { data: settings };
      },
    };
    const load = uiLoader({
      'react-native': {
        Image: 'Image',
        Switch: 'Switch',
        useWindowDimensions: () => ({ width, height: 844 }),
        FlatList: ({ ListHeaderComponent, ListEmptyComponent, data, renderItem, ListFooterComponent }) =>
          React.createElement(
            'List',
            null,
            ListHeaderComponent,
            data.length
              ? data.map((item) => React.cloneElement(renderItem({ item }), { key: item.id }))
              : ListEmptyComponent,
            ListFooterComponent
          ),
      },
      'expo-router': { useFocusEffect: (callback) => React.useEffect(callback, [callback]) },
      [file('api/superAdminClient.ts')]: { superAdminClient: api },
      [file('components/ui/Drawer.tsx')]: {
        Drawer: ({ children, onClose, title }) => React.createElement('Drawer', { onClose, title }, children),
      },
    });
    const Screen = load(file('screens/whatsapp/WhatsAppScreen.tsx')).default;
    let rendered;
    await act(async () => {
      rendered = create(React.createElement(Screen));
    });
    t.after(() => act(() => rendered.unmount()));
    const root = rendered.root;
    const press = async (label) => {
      const button = pressable(root, label);
      assert.ok(button, 'Missing button ' + label);
      await act(async () => {
        await button.props.onPress();
      });
    };
    assert.match(textOf(root), /allowlist is empty/);
    await press('Connect / Show QR');
    assert.match(root.findByType('Image').props.source.uri, /^data:image\/png/);
    await press('Disconnect / Logout');
    assert.equal(session.status, 'qr_ready');
    await press('Confirm logout');
    assert.equal(session.status, 'logged_out');
    await press('Pause automation');
    assert.equal(lead.automation_paused, true);
    await press('Resume automation');
    assert.equal(lead.automation_paused, false);
    await press('View chat');
    assert.match(textOf(root.findByType('Drawer')), /Client.*Bot.*Team/);
    act(() => root.findByType('Drawer').props.onClose());
    await press('Mark qualified');
    assert.equal(lead.status, 'qualified');
    await press('New');
    assert.match(textOf(root), /No leads on this page/);
    await press('Show all leads');
    await press('Automation settings');
    act(() => root.findByType('Switch').props.onValueChange(false));
    await press('Save settings');
    assert.equal(settings.enabled, false);
  });
