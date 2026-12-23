#include <bits/stdc++.h>
using namespace std;

int main() {
    string s;
    getline(cin, s);
    if (!s.empty() && s.back() == '\r') s.pop_back();
    string t;
    for (size_t i = 0; i < s.size(); ++i) {
        unsigned char c = (unsigned char)s[i];
        if (isalnum(c)) t.push_back((char)tolower(c));
    }
    bool ok = true;
    for (int i = 0, j = (int)t.size() - 1; i < j; ++i, --j) {
        if (t[i] != t[j]) { ok = false; break; }
    }
    cout << (ok ? "YES" : "NO") << ' ' << t.size() << '\n';
    return 0;
}
