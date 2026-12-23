#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    long long n;
    cin >> n;
    if (n == 0) {
        cout << "0\n";
        return 0;
    }
    string s;
    while (n > 0) {
        s.push_back(char('0' + (n & 1)));
        n >>= 1;
    }
    reverse(s.begin(), s.end());
    cout << s << '\n';
    return 0;
}
