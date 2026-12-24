import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:http/http.dart' as http;
import 'package:shared_preferences/shared_preferences.dart';

class PrepFlowApiClient {
  static const String defaultBaseUrl = String.fromEnvironment(
    'API_BASE_URL',
    defaultValue: 'http://10.0.2.2:8000',
  );
  static const String _tokenKey = 'prepflow_jwt';

  final String baseUrl;
  String? _token;

  PrepFlowApiClient({this.baseUrl = defaultBaseUrl});

  String? get token => _token;

  Future<void> loadSavedToken() async {
    final prefs = await SharedPreferences.getInstance();
    _token = prefs.getString(_tokenKey);
  }

  Future<void> _saveToken(String token) async {
    _token = token;
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_tokenKey, token);
  }

  Future<void> logout() async {
    _token = null;
    final prefs = await SharedPreferences.getInstance();
    await prefs.remove(_tokenKey);
  }

  Map<String, String> _headers({bool auth = false}) {
    final map = <String, String>{'Content-Type': 'application/json'};
    if (auth && _token != null) {
      map['Authorization'] = 'Bearer $_token';
    }
    return map;
  }

  dynamic _decode(http.Response res) {
    final body = res.body.isEmpty ? null : jsonDecode(res.body);
    if (res.statusCode >= 200 && res.statusCode < 300) return body;
    final detail = body is Map<String, dynamic> && body['detail'] != null
        ? body['detail'].toString()
        : 'Request failed (${res.statusCode})';
    throw Exception(detail);
  }

  Future<void> register(String name, String email, String password) async {
    final res = await http.post(
      Uri.parse('$baseUrl/api/v1/auth/register'),
      headers: _headers(),
      body: jsonEncode({'full_name': name, 'email': email, 'password': password}),
    );
    final data = _decode(res) as Map<String, dynamic>;
    await _saveToken(data['access_token'] as String);
  }

  Future<void> login(String email, String password) async {
    final res = await http.post(
      Uri.parse('$baseUrl/api/v1/auth/login'),
      headers: _headers(),
      body: jsonEncode({'email': email, 'password': password}),
    );
    final data = _decode(res) as Map<String, dynamic>;
    await _saveToken(data['access_token'] as String);
  }

  Future<List<Map<String, dynamic>>> listDecks() async {
    final res = await http.get(
      Uri.parse('$baseUrl/api/v1/decks'),
      headers: _headers(auth: true),
    );
    return (_decode(res) as List<dynamic>).cast<Map<String, dynamic>>();
  }

  Future<void> createDeck(String title, String topic) async {
    final res = await http.post(
      Uri.parse('$baseUrl/api/v1/decks'),
      headers: _headers(auth: true),
      body: jsonEncode({'title': title, 'topic': topic}),
    );
    _decode(res);
  }

  Future<List<Map<String, dynamic>>> getDueCards(int deckId) async {
    final res = await http.get(
      Uri.parse('$baseUrl/api/v1/decks/$deckId/due'),
      headers: _headers(auth: true),
    );
    return (_decode(res) as List<dynamic>).cast<Map<String, dynamic>>();
  }

  Future<void> submitReview(int cardId, int quality) async {
    final res = await http.post(
      Uri.parse('$baseUrl/api/v1/cards/$cardId/review'),
      headers: _headers(auth: true),
      body: jsonEncode({'quality': quality}),
    );
    _decode(res);
  }

  Future<Map<String, dynamic>> getAnalytics() async {
    final res = await http.get(
      Uri.parse('$baseUrl/api/v1/analytics/summary'),
      headers: _headers(auth: true),
    );
    return _decode(res) as Map<String, dynamic>;
  }
}

void main() {
  runApp(const PrepFlowApp());
}

class PrepFlowApp extends StatefulWidget {
  const PrepFlowApp({super.key});

  @override
  State<PrepFlowApp> createState() => _PrepFlowAppState();
}

class _PrepFlowAppState extends State<PrepFlowApp> {
  final _api = PrepFlowApiClient();
  bool _ready = false;
  bool _authed = false;

  @override
  void initState() {
    super.initState();
    _init();
  }

  Future<void> _init() async {
    await _api.loadSavedToken();
    setState(() {
      _authed = _api.token != null;
      _ready = true;
    });
  }

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'PrepFlow',
      debugShowCheckedModeBanner: false,
      theme: ThemeData(
        scaffoldBackgroundColor: const Color(0xFF080711),
        colorScheme: ColorScheme.fromSeed(
          seedColor: const Color(0xFF8B5CF6),
          brightness: Brightness.dark,
          primary: const Color(0xFF8B5CF6),
          surface: const Color(0xFF121020),
        ),
        appBarTheme: const AppBarTheme(
          backgroundColor: Color(0xFF121020),
          foregroundColor: Color(0xFFF3F1FF),
          elevation: 0,
        ),
        inputDecorationTheme: InputDecorationTheme(
          filled: true,
          fillColor: const Color(0xFF1A1730),
          border: OutlineInputBorder(
            borderRadius: BorderRadius.circular(12),
            borderSide: const BorderSide(color: Color(0xFF2A2548)),
          ),
          enabledBorder: OutlineInputBorder(
            borderRadius: BorderRadius.circular(12),
            borderSide: const BorderSide(color: Color(0xFF2A2548)),
          ),
        ),
        filledButtonTheme: FilledButtonThemeData(
          style: FilledButton.styleFrom(
            backgroundColor: const Color(0xFF8B5CF6),
            foregroundColor: Colors.white,
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(12),
            ),
          ),
        ),
        useMaterial3: true,
      ),
      home: !_ready
          ? const Scaffold(body: Center(child: CircularProgressIndicator()))
          : !_authed
              ? _AuthScreen(
                  api: _api,
                  onSuccess: () => setState(() => _authed = true),
                )
              : _DecksHome(
                  api: _api,
                  onLogout: () async {
                    await _api.logout();
                    setState(() => _authed = false);
                  },
                ),
    );
  }
}

class _AuthScreen extends StatefulWidget {
  final PrepFlowApiClient api;
  final VoidCallback onSuccess;

  const _AuthScreen({required this.api, required this.onSuccess});

  @override
  State<_AuthScreen> createState() => _AuthScreenState();
}

class _AuthScreenState extends State<_AuthScreen> {
  bool _register = false;
  bool _busy = false;
  String? _error;
  final _nameCtrl = TextEditingController();
  final _emailCtrl = TextEditingController();
  final _passCtrl = TextEditingController();

  @override
  void dispose() {
    _nameCtrl.dispose();
    _emailCtrl.dispose();
    _passCtrl.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      if (_register) {
        await widget.api.register(_nameCtrl.text.trim(), _emailCtrl.text.trim(), _passCtrl.text);
      } else {
        await widget.api.login(_emailCtrl.text.trim(), _passCtrl.text);
      }
      widget.onSuccess();
    } catch (e) {
      setState(() => _error = e.toString());
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(
                'PrepFlow',
                style: Theme.of(context).textTheme.headlineMedium?.copyWith(fontWeight: FontWeight.bold),
              ),
              const SizedBox(height: 16),
              if (_error != null) Text(_error!, style: const TextStyle(color: Colors.red)),
              if (_register) ...[
                TextField(controller: _nameCtrl, decoration: const InputDecoration(labelText: 'Full name')),
                const SizedBox(height: 8),
              ],
              TextField(controller: _emailCtrl, decoration: const InputDecoration(labelText: 'Email')),
              const SizedBox(height: 8),
              TextField(controller: _passCtrl, obscureText: true, decoration: const InputDecoration(labelText: 'Password')),
              const SizedBox(height: 16),
              FilledButton(
                onPressed: _busy ? null : _submit,
                child: Text(_register ? 'Create Account' : 'Sign In'),
              ),
              TextButton(
                onPressed: () => setState(() => _register = !_register),
                child: Text(_register ? 'Already registered? Sign in' : 'Create account'),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _DecksHome extends StatefulWidget {
  final PrepFlowApiClient api;
  final VoidCallback onLogout;

  const _DecksHome({required this.api, required this.onLogout});

  @override
  State<_DecksHome> createState() => _DecksHomeState();
}

class _DecksHomeState extends State<_DecksHome> {
  List<Map<String, dynamic>> _decks = const [];
  Map<String, dynamic>? _stats;
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    final res = await Future.wait([widget.api.listDecks(), widget.api.getAnalytics()]);
    if (mounted) {
      setState(() {
        _decks = res[0] as List<Map<String, dynamic>>;
        _stats = res[1] as Map<String, dynamic>;
        _loading = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('PrepFlow Decks'),
        actions: [IconButton(onPressed: widget.onLogout, icon: const Icon(Icons.logout))],
      ),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : RefreshIndicator(
              onRefresh: _load,
              child: ListView(
                padding: const EdgeInsets.all(16),
                children: [
                  if (_stats != null)
                    Card(
                      child: Padding(
                        padding: const EdgeInsets.all(16),
                        child: Text(
                          'Due: ${_stats!['due_now']} · Accuracy: ${_stats!['accuracy_percent']}% · Streak: ${_stats!['streak_days']}d',
                        ),
                      ),
                    ),
                  const SizedBox(height: 12),
                  ..._decks.map(
                    (d) => Card(
                      child: ListTile(
                        title: Text(d['title'] as String),
                        subtitle: Text('${d['topic']} · ${d['due_count']} due'),
                        onTap: () async {
                          await Navigator.push(
                            context,
                            MaterialPageRoute<void>(
                              builder: (_) => _StudyPage(
                                api: widget.api,
                                deckId: d['id'] as int,
                                title: d['title'] as String,
                              ),
                            ),
                          );
                          await _load();
                        },
                      ),
                    ),
                  ),
                ],
              ),
            ),
    );
  }
}

class _StudyPage extends StatefulWidget {
  final PrepFlowApiClient api;
  final int deckId;
  final String title;

  const _StudyPage({required this.api, required this.deckId, required this.title});

  @override
  State<_StudyPage> createState() => _StudyPageState();
}

class _StudyPageState extends State<_StudyPage> {
  List<Map<String, dynamic>> _due = const [];
  bool _loading = true;
  bool _reveal = false;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    final cards = await widget.api.getDueCards(widget.deckId);
    if (mounted) {
      setState(() {
        _due = cards;
        _reveal = false;
        _loading = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final card = _due.isNotEmpty ? _due.first : null;
    return Scaffold(
      appBar: AppBar(title: Text(widget.title)),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : card == null
              ? const Center(child: Text('All due cards reviewed!'))
              : Padding(
                  padding: const EdgeInsets.all(20),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      Text(card['question'] as String, style: Theme.of(context).textTheme.titleLarge),
                      const SizedBox(height: 16),
                      if (!_reveal)
                        FilledButton(
                          onPressed: () => setState(() => _reveal = true),
                          child: const Text('Show Answer'),
                        )
                      else ...[
                        Text(card['answer'] as String),
                        const SizedBox(height: 24),
                        Wrap(
                          spacing: 8,
                          children: [
                            for (final entry in [(1, 'Again'), (3, 'Hard'), (4, 'Good'), (5, 'Easy')])
                              OutlinedButton(
                                onPressed: () async {
                                  await widget.api.submitReview(card['id'] as int, entry.$1);
                                  await _load();
                                },
                                child: Text(entry.$2),
                              ),
                          ],
                        ),
                      ],
                    ],
                  ),
                ),
    );
  }
}
