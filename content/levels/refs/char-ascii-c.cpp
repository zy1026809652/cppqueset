#include <bits/stdc++.h>
using namespace std;

int main() {
    int k;
    cin >> k;
    string dummy;
    getline(cin, dummy);
    string s;
    getline(cin, s);
    if (!s.empty() && s.back() == '\r') s.pop_back();
    int up = 0, lo = 0, dg = 0, ot = 0;
    int s26 = ((k % 26) + 26) % 26;
    int s10 = ((k % 10) + 10) % 10;
    for (size_t i = 0; i < s.size(); ++i) {
        char c = s[i];
        if (c >= 'A' && c <= 'Z') {
            up++;
            s[i] = (char)('A' + (c - 'A' + s26) % 26);
        } else if (c >= 'a' && c <= 'z') {
            lo++;
            s[i] = (char)('a' + (c - 'a' + s26) % 26);
        } else if (c >= '0' && c <= '9') {
            dg++;
            s[i] = (char)('0' + (c - '0' + s10) % 10);
        } else {
            ot++;
        }
    }
    cout << s << '\n' << up << ' ' << lo << ' ' << dg << ' ' << ot << '\n';
    return 0;
}
