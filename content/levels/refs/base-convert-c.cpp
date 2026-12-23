#include <bits/stdc++.h>
using namespace std;

int charVal(char c) {
    if (c >= '0' && c <= '9') return c - '0';
    return c - 'A' + 10;
}

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int m, k;
    string s;
    cin >> m >> k >> s;
    unsigned long long val = 0;
    for (size_t i = 0; i < s.size(); ++i) {
        val = val * (unsigned long long)m + (unsigned long long)charVal(s[i]);
    }
    if (val == 0) {
        cout << "0\n";
        return 0;
    }
    const char digits[] = "0123456789ABCDEF";
    string out;
    while (val > 0) {
        out.push_back(digits[val % k]);
        val /= k;
    }
    reverse(out.begin(), out.end());
    cout << out << '\n';
    return 0;
}
