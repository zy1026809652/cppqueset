#include <bits/stdc++.h>
using namespace std;

bool isPal(const string &s, int l, int r) {
    while (l < r) {
        if (s[l] != s[r]) return false;
        l++; r--;
    }
    return true;
}

int main() {
    string s;
    cin >> s;
    int i = 0, j = (int)s.size() - 1;
    while (i < j && s[i] == s[j]) { i++; j--; }
    if (i >= j) {
        cout << "YES 0\n";
        return 0;
    }
    if (isPal(s, i + 1, j)) cout << "YES " << (i + 1) << '\n';
    else if (isPal(s, i, j - 1)) cout << "YES " << (j + 1) << '\n';
    else cout << "NO\n";
    return 0;
}
