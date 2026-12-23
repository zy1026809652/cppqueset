#include <bits/stdc++.h>
using namespace std;

int main() {
    int n;
    cin >> n;
    long long fact = 1, sum = 0;
    for (int i = 1; i <= n; ++i) {
        fact *= i;
        sum += fact;
    }
    cout << sum << '\n' << fact << '\n';
    return 0;
}
